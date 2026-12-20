import makeS3Client from "./make-s3-client";
import s3ErrorMessage from "./s3-error-message";
import type { S3Config } from "./s3-types";

type Params = {
    config: S3Config;
    bucket: string;
};

const ProbeKey = ".cobble-check";

/**
 * Whether the key can write to the bucket: one tiny object is written and
 * removed. Reading and listing can work with a token that is read-only,
 * which then fails at the first backup; this finds out when it is saved.
 * Returns the reason when it can't, null when it can.
 */
export default async function checkS3Write({ config, bucket }: Params): Promise<string | null> {
    const file = makeS3Client({ config, bucket }).file(ProbeKey);

    try {
        await file.write("ok");
    } catch (error: unknown) {
        return s3ErrorMessage({ error });
    }

    await file.delete().catch(() => {});

    return null;
}
