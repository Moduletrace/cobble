import type { BUN_SQLITE_COBBLE_S3_BUCKETS } from "@/db/types/db";
import type { S3Config } from "@/src/functions/backend/s3/s3-types";
import { decrypt } from "@/src/utils/crypt";

type Params = {
    row: BUN_SQLITE_COBBLE_S3_BUCKETS;
};

/**
 * What it takes to reach a bucket's service: its row with the key read
 * back. The result never goes to a client.
 */
export default async function grabS3BucketConfig({ row }: Params): Promise<S3Config> {
    return {
        provider: (row.provider || "aws") as S3Config["provider"],
        endpoint: row.endpoint,
        region: row.region,
        access_key_id: row.access_key_id || "",
        secret_access_key: row.secret_access_key ? await decrypt(row.secret_access_key) : "",
    };
}
