import grabS3BucketConfig from "@/src/functions/backend/db/s3-buckets/grab-s3-bucket-config";
import grabPrimaryS3Bucket from "@/src/functions/backend/db/s3-buckets/grab-primary-s3-bucket";
import listS3Objects from "@/src/functions/backend/s3/list-s3-objects";
import makeS3Client from "@/src/functions/backend/s3/make-s3-client";
import { logError } from "@/src/functions/backend/logger";
import s3ErrorMessage from "@/src/functions/backend/s3/s3-error-message";
import s3BackupKey, { s3BackupFolder, type S3BackupKind } from "./s3-backup-key";

type Params = {
    kind: S3BackupKind;
    name: string;
    /**
     * The finished backup on disk.
     */
    path: string;
    user_id?: number | string;
};

export type S3BackupUpload = {
    /**
     * Where it went; null when no bucket takes backups.
     */
    bucket: string | null;
    error?: string;
};

/**
 * Sends a finished backup to the primary bucket when there is one that
 * takes backups, and keeps only the newest `backups_keep` of that kind
 * there. Never throws: the local backup is already made and good, so a
 * bucket that fails is reported on the run and in the logs, not as a failed
 * backup.
 */
export default async function uploadBackupToS3({ kind, name, path, user_id }: Params): Promise<S3BackupUpload> {
    let bucket: string | null = null;

    try {
        const row = await grabPrimaryS3Bucket();

        if (!row?.backups_enabled) return { bucket: null };

        bucket = row.bucket || null;

        const config = await grabS3BucketConfig({ row });
        const client = makeS3Client({ config, bucket: row.bucket! });

        await client.file(s3BackupKey({ kind, name })).write(Bun.file(path));

        const keep = Number(row.backups_keep) || 0;

        if (keep > 0) {
            const { objects } = await listS3Objects({ config, bucket: row.bucket!, prefix: s3BackupFolder({ kind }) });
            const stale = objects
                .sort((a, b) => String(b.last_modified).localeCompare(String(a.last_modified)))
                .slice(keep);

            await Promise.all(stale.map((object) => client.delete(object.key)));
        }

        return { bucket };
    } catch (error: unknown) {
        const reason = s3ErrorMessage({ error });

        await logError({
            title: "Backup couldn't be sent to S3",
            error: new Error(reason),
            user_id: user_id ? Number(user_id) : undefined,
        }).catch(() => {});

        return { bucket, error: reason };
    }
}
