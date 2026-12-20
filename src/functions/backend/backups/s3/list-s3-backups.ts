import grabS3BucketConfig from "@/src/functions/backend/db/s3-buckets/grab-s3-bucket-config";
import grabPrimaryS3Bucket from "@/src/functions/backend/db/s3-buckets/grab-primary-s3-bucket";
import listS3Objects from "@/src/functions/backend/s3/list-s3-objects";
import s3BackupKey, { s3BackupFolder, type S3BackupKind } from "./s3-backup-key";

export type S3Backup = {
    kind: S3BackupKind;
    name: string;
    size: number;
    created_at: number;
};

/**
 * The backups in the primary bucket, newest first. Anything under
 * `backups/` that isn't named like a backup is left out.
 */
export default async function listS3Backups(): Promise<{ bucket: string | null; backups: S3Backup[] }> {
    const row = await grabPrimaryS3Bucket();

    if (!row?.bucket) return { bucket: null, backups: [] };

    const config = await grabS3BucketConfig({ row });
    const backups: S3Backup[] = [];

    for (const kind of ["db", "data"] as const) {
        const { objects } = await listS3Objects({ config, bucket: row.bucket, prefix: s3BackupFolder({ kind }) });

        for (const object of objects) {
            const name = object.key.slice(s3BackupFolder({ kind }).length);

            try {
                s3BackupKey({ kind, name });
            } catch {
                continue;
            }

            backups.push({
                kind,
                name,
                size: object.size,
                created_at: Date.parse(object.last_modified || "") || Number(name.match(/(\d+)(?:\.tar\.gz)?$/)?.[1]) || 0,
            });
        }
    }

    return { bucket: row.bucket, backups: backups.sort((a, b) => b.created_at - a.created_at) };
}
