import BunSQLite from "@moduletrace/bun-sqlite";
import AppError from "@/src/utils/app-error";
import assertS3Manager from "./assert-s3-manager";
import grabS3BucketRow from "./grab-s3-bucket-row";

type Params = {
    user_id: number | string;
    s3_bucket_id: number | string;
};

/**
 * Gives up a rename that failed: the bucket keeps its old name and
 * content, which were never touched. What was already copied into the new
 * bucket stays there for the user to delete.
 */
export default async function cancelS3BucketMove({ user_id, s3_bucket_id }: Params) {
    await assertS3Manager({ user_id });

    const row = await grabS3BucketRow({ s3_bucket_id });

    if (row.move_status == "copying") {
        throw new AppError("The copy is still running. Wait for it to fail or finish.");
    }

    if (!row.move_to) return;

    await BunSQLite.sql({
        sql: `UPDATE s3_buckets SET move_to = NULL, move_status = 'idle', move_error = NULL, updated_at = ? WHERE id = ?`,
        values: [Date.now(), Number(row.id)],
    });
}
