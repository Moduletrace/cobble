import s3Endpoint, { s3SigningRegion } from "./s3-endpoint";
import type { S3Config } from "./s3-types";

type Params = {
    config: S3Config;
    bucket: string;
};

/**
 * Bun's own S3 client for one bucket: path-style addressing, which every
 * provider (R2 and self-hosted ones included) answers.
 */
export default function makeS3Client({ config, bucket }: Params) {
    return new Bun.S3Client({
        accessKeyId: config.access_key_id,
        secretAccessKey: config.secret_access_key,
        endpoint: s3Endpoint({ config }),
        region: s3SigningRegion({ config }),
        bucket,
        virtualHostedStyle: false,
    });
}
