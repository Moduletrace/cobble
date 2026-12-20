import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_S3_BUCKETS } from "@/db/types/db";
import AppError from "@/src/utils/app-error";

type Params = {
    s3_bucket_id: number | string;
};

/**
 * One bucket's row, secret included (still encrypted). Server side only.
 */
export default async function grabS3BucketRow({ s3_bucket_id }: Params) {
    const res = await BunSQLite.sql<BUN_SQLITE_COBBLE_S3_BUCKETS>({
        sql: `SELECT * FROM s3_buckets WHERE id = ?`,
        values: [s3_bucket_id],
    });

    const row = res.payload?.[0];

    if (!row?.id) throw new AppError("That bucket isn't there.");

    return row;
}
