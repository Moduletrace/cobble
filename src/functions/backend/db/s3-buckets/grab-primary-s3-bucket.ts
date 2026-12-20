import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_S3_BUCKETS } from "@/db/types/db";
import isS3BucketUsable from "./is-s3-bucket-usable";

/**
 * The primary bucket's row when it can be used now (on, not mid-rename),
 * else null. Where backups go.
 */
export default async function grabPrimaryS3Bucket() {
    const res = await BunSQLite.sql<BUN_SQLITE_COBBLE_S3_BUCKETS>({
        sql: `SELECT * FROM s3_buckets WHERE is_primary = 1 LIMIT 1`,
        values: [],
    });

    const row = res.payload?.[0];

    return row?.id && isS3BucketUsable({ row }) ? row : null;
}
