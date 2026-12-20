import BunSQLite from "@moduletrace/bun-sqlite";
import copyS3Bucket from "@/src/functions/backend/s3/copy-s3-bucket";
import deleteS3Bucket from "@/src/functions/backend/s3/delete-s3-bucket";
import logEvent, { logError } from "@/src/functions/backend/logger";
import createKeyLock from "@/src/utils/create-key-lock";
import grabS3BucketConfig from "./grab-s3-bucket-config";
import grabS3BucketRow from "./grab-s3-bucket-row";

type Params = {
    s3_bucket_id: number | string;
    user_id?: number | string;
};

const locks = createKeyLock();

/**
 * Carries a rename out: copies everything into the bucket named in
 * `move_to`, checks the copy object by object, and only then points the row
 * at the new bucket and deletes the old one. The old bucket stays the row's
 * until the switch, so anything that goes wrong (a failed copy, a restart)
 * leaves the install exactly as it was. Never awaited by a request: the
 * settings page reads `move_status`. Safe to run again after a failure; the
 * copy overwrites what it already wrote.
 */
export default function runS3BucketMove({ s3_bucket_id, user_id }: Params) {
    return locks.run({ key: String(s3_bucket_id), task: () => move({ s3_bucket_id, user_id }) });
}

async function move({ s3_bucket_id, user_id }: Params) {
    const row = await grabS3BucketRow({ s3_bucket_id });

    if (!row.move_to) return;

    const from = row.bucket || "";
    const to = row.move_to;

    try {
        const config = await grabS3BucketConfig({ row });

        await BunSQLite.sql({
            sql: `UPDATE s3_buckets SET move_status = 'copying', move_error = NULL, updated_at = ? WHERE id = ?`,
            values: [Date.now(), Number(row.id)],
        });

        const copied = await copyS3Bucket({ config, from, to });

        /**
         * Everything is there and checked: switch first, delete after, so a
         * failure to delete never loses the bucket the row points at.
         */
        await BunSQLite.sql({
            sql: `UPDATE s3_buckets SET bucket = ?, move_to = NULL, move_status = 'idle', move_error = NULL, updated_at = ? WHERE id = ?`,
            values: [to, Date.now(), Number(row.id)],
        });

        let leftover: string | null = null;

        try {
            await deleteS3Bucket({ config, bucket: from });
        } catch (error: unknown) {
            leftover = error instanceof Error ? error.message : String(error);

            await BunSQLite.sql({
                sql: `UPDATE s3_buckets SET move_error = ? WHERE id = ?`,
                values: [leftover, Number(row.id)],
            });
        }

        await logEvent({
            title: "S3 bucket renamed",
            category: "system",
            user_id: user_id ? Number(user_id) : undefined,
            plain_text: `Bucket ${from} was copied to ${to} (${copied.count} objects, ${copied.bytes} bytes) and ${leftover ? "could not be deleted" : "deleted"}.`,
            metadata: { s3_bucket_id: Number(row.id) },
        }).catch(() => {});
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);

        await BunSQLite.sql({
            sql: `UPDATE s3_buckets SET move_status = 'failed', move_error = ?, updated_at = ? WHERE id = ?`,
            values: [message.slice(0, 1000), Date.now(), Number(row.id)],
        });

        await logError({
            title: "S3 bucket rename failed",
            error,
            user_id: user_id ? Number(user_id) : undefined,
        }).catch(() => {});
    }
}
