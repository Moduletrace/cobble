import s3BucketRequest from "./s3-bucket-request";
import type { S3Config } from "./s3-types";

export type S3BucketState = "exists" | "missing" | "denied" | "wrong_region" | "unreachable";

type Params = {
    config: S3Config;
    bucket: string;
};

/**
 * Whether a bucket is there and the key may use it. `denied` means it
 * exists (HEAD says so) but not for this key, or that the key can't tell:
 * R2 tokens scoped to one bucket answer that way for any other name.
 */
export default async function grabS3BucketState({ config, bucket }: Params): Promise<S3BucketState> {
    try {
        const res = await s3BucketRequest({ config, bucket, method: "HEAD" });

        if (res.ok) return "exists";
        if (res.status == 404) return "missing";
        if (res.status == 301 || res.status == 307) return "wrong_region";
        if (res.status == 401 || res.status == 403) return "denied";

        return "unreachable";
    } catch {
        return "unreachable";
    }
}
