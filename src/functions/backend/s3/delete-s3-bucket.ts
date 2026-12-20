import AppError from "@/src/utils/app-error";
import listS3Objects from "./list-s3-objects";
import makeS3Client from "./make-s3-client";
import s3BucketRequest from "./s3-bucket-request";
import type { S3Config } from "./s3-types";

type Params = {
    config: S3Config;
    bucket: string;
};

/**
 * Empties a bucket and deletes it. A bucket that is already gone counts as
 * deleted. Callers delete only what they have already copied elsewhere.
 */
export default async function deleteS3Bucket({ config, bucket }: Params) {
    const client = makeS3Client({ config, bucket });

    for (;;) {
        const { objects } = await listS3Objects({ config, bucket, limit: 1000 });

        if (!objects.length) break;

        await Promise.all(objects.map((object) => client.delete(object.key)));
    }

    const res = await s3BucketRequest({ config, bucket, method: "DELETE" });

    if (res.ok || res.status == 404) return;

    throw new AppError(`The old bucket ${bucket} was emptied but the service wouldn't delete it (${res.status}). Delete it there by hand.`);
}
