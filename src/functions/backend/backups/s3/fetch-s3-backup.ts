import fs from "fs";
import path from "path";
import grabS3BucketConfig from "@/src/functions/backend/db/s3-buckets/grab-s3-bucket-config";
import grabPrimaryS3Bucket from "@/src/functions/backend/db/s3-buckets/grab-primary-s3-bucket";
import makeS3Client from "@/src/functions/backend/s3/make-s3-client";
import AppError from "@/src/utils/app-error";
import grabBackupArchiveDir from "@/src/utils/grab-backup-archive-dir";
import grabDbBackupDir from "../grab-db-backup-dir";
import s3BackupKey, { type S3BackupKind } from "./s3-backup-key";

type Params = {
    kind: S3BackupKind;
    name: string;
};

/**
 * Brings a backup from the primary bucket back into the local list, where
 * the usual restore picks it up. It is written under a `.part` name first
 * (the lists only show finished files) and an existing local copy is never
 * replaced. Returns the name it has locally.
 */
export default async function fetchS3Backup({ kind, name }: Params) {
    const key = s3BackupKey({ kind, name });
    const row = await grabPrimaryS3Bucket();

    if (!row?.bucket) throw new AppError("There is no primary bucket to bring it from.");

    const dir = kind == "db" ? grabDbBackupDir() : grabBackupArchiveDir();
    const target = path.join(dir, name);

    if (fs.existsSync(target)) throw new AppError("That backup is already on this machine.");

    fs.mkdirSync(dir, { recursive: true });

    const file = makeS3Client({ config: await grabS3BucketConfig({ row }), bucket: row.bucket }).file(key);

    if (!(await file.exists())) throw new AppError("That backup isn't in the bucket any more.");

    const part = `${target}.part`;

    try {
        await Bun.write(part, file);
        fs.renameSync(part, target);
    } finally {
        fs.rmSync(part, { force: true });
    }

    return name;
}
