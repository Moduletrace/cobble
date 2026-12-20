import grabS3BucketConfig from "@/src/functions/backend/db/s3-buckets/grab-s3-bucket-config";
import grabPrimaryS3Bucket from "@/src/functions/backend/db/s3-buckets/grab-primary-s3-bucket";
import makeS3Client from "@/src/functions/backend/s3/make-s3-client";
import AppError from "@/src/utils/app-error";
import s3BackupKey, { type S3BackupKind } from "./s3-backup-key";

type Params = {
    kind: S3BackupKind;
    name: string;
};

/**
 * Deletes one backup from the primary bucket. The local copy is untouched.
 */
export default async function deleteS3Backup({ kind, name }: Params) {
    const key = s3BackupKey({ kind, name });
    const row = await grabPrimaryS3Bucket();

    if (!row?.bucket) throw new AppError("There is no primary bucket.");

    await makeS3Client({ config: await grabS3BucketConfig({ row }), bucket: row.bucket }).delete(key);
}
