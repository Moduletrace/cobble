import AppError from "@/src/utils/app-error";
import grabS3BucketState from "./grab-s3-bucket-state";
import s3BucketRequest from "./s3-bucket-request";
import { s3SigningRegion } from "./s3-endpoint";
import type { S3Config } from "./s3-types";

type Params = {
    config: S3Config;
    bucket: string;
};

/**
 * Makes sure the bucket is there: used as it is when it exists, created when
 * it doesn't. Returns whether this call created it, so a failed save can
 * take back what it made and nothing else. A bucket that exists but isn't
 * the key's is refused (S3 names are global on Amazon).
 */
export default async function ensureS3Bucket({ config, bucket }: Params): Promise<{ created: boolean }> {
    const state = await grabS3BucketState({ config, bucket });

    if (state == "exists") return { created: false };

    if (state == "wrong_region") {
        throw new AppError(`The bucket ${bucket} exists in another region. Set the region it was made in.`);
    }

    if (state == "unreachable") {
        throw new AppError("Couldn't reach the service. Check the endpoint address and your network.");
    }

    const region = s3SigningRegion({ config });
    const body =
        config.provider == "aws" && region != "us-east-1"
            ? `<CreateBucketConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><LocationConstraint>${region}</LocationConstraint></CreateBucketConfiguration>`
            : "";

    const res = await s3BucketRequest({ config, bucket, method: "PUT", body });

    if (res.ok) return { created: true };

    const text = (await res.text().catch(() => "")).slice(0, 300);

    if (res.status == 409 || /BucketAlreadyExists|BucketAlreadyOwnedByYou/.test(text)) {
        if (/BucketAlreadyOwnedByYou/.test(text)) return { created: false };

        throw new AppError(
            `The name ${bucket} is taken by someone else's bucket. Bucket names are shared by everyone on ${config.provider == "aws" ? "Amazon S3" : "this service"}: pick another.`,
        );
    }

    if (res.status == 401 || res.status == 403) {
        throw new AppError(
            `The key can't create ${bucket} (${res.status}). Give it permission to create buckets, or make the bucket yourself under that name and save again.`,
        );
    }

    throw new AppError(`The service refused to create ${bucket} (${res.status}${text ? `: ${text}` : ""}).`);
}
