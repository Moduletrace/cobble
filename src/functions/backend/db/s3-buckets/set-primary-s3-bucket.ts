import BunSQLite from "@moduletrace/bun-sqlite";
import AppError from "@/src/utils/app-error";
import assertS3Manager from "./assert-s3-manager";
import grabS3BucketRow from "./grab-s3-bucket-row";

type Params = {
    user_id: number | string;
    s3_bucket_id: number | string;
};

/**
 * Makes one bucket the primary, the one backups go to and bots use when
 * they name none. Exactly one at a time.
 */
export default async function setPrimaryS3Bucket({ user_id, s3_bucket_id }: Params) {
    await assertS3Manager({ user_id });

    const row = await grabS3BucketRow({ s3_bucket_id });

    if (!row.enabled) throw new AppError("Turn the bucket on before making it the primary one.");

    await BunSQLite.sql({
        sql: `UPDATE s3_buckets SET is_primary = CASE WHEN id = ? THEN 1 ELSE 0 END, updated_at = ?`,
        values: [Number(row.id), Date.now()],
    });
}
