import AppError from "@/src/utils/app-error";
import listS3Objects from "./list-s3-objects";
import makeS3Client from "./make-s3-client";
import type { S3Config } from "./s3-types";

type Params = {
    config: S3Config;
    from: string;
    to: string;
};

const Parallel = 4;

/**
 * Copies every object of one bucket into another and then checks the
 * copy: same keys, same sizes. Throws on the first difference. Nothing is
 * deleted here, so a failure leaves the source whole. Objects are streamed
 * through this process (no service-side copy exists across providers).
 */
export default async function copyS3Bucket({ config, from, to }: Params) {
    const source = makeS3Client({ config, bucket: from });
    const target = makeS3Client({ config, bucket: to });
    const { objects } = await listS3Objects({ config, bucket: from });

    let index = 0;

    await Promise.all(
        Array.from({ length: Math.min(Parallel, objects.length) }, async () => {
            while (index < objects.length) {
                const object = objects[index++]!;

                await target.file(object.key).write(source.file(object.key));
            }
        }),
    );

    const copied = new Map((await listS3Objects({ config, bucket: to })).objects.map((o) => [o.key, o.size]));

    for (const object of objects) {
        if (copied.get(object.key) !== object.size) {
            throw new AppError(
                `The copy of ${object.key} doesn't match the original (${copied.get(object.key) ?? "missing"} against ${object.size} bytes). Nothing was deleted.`,
            );
        }
    }

    return { count: objects.length, bytes: objects.reduce((sum, object) => sum + object.size, 0) };
}
