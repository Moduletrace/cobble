import fs from "fs";
import path from "path";
import { grabFailedS3Upload, settleDataBackupS3 } from "@/src/functions/backend/backups/data-backup-run";
import AppError from "@/src/utils/app-error";
import grabBackupArchiveDir from "@/src/utils/grab-backup-archive-dir";
import resolveDbBackupPath from "../resolve-db-backup-path";
import uploadBackupToS3, { type S3BackupUpload } from "./upload-backup-to-s3";

type Params = {
    user_id?: number | string;
};

/**
 * Sends the backup whose copy in S3 failed again, from the file on this
 * machine. Settles the run's note with the new result: gone when it worked,
 * the new reason when it didn't. Returns that result.
 */
export default async function retryS3BackupUpload({ user_id }: Params): Promise<S3BackupUpload> {
    const failed = grabFailedS3Upload();

    if (!failed) throw new AppError("There is no failed upload to try again.");

    const file =
        failed.kind == "db"
            ? resolveDbBackupPath({ backup_name: failed.name })
            : path.join(grabBackupArchiveDir(), failed.name);

    if (!fs.existsSync(file)) {
        throw new AppError(`${failed.name} is no longer on this machine, so it can't be sent. Make a new backup.`);
    }

    const result = await uploadBackupToS3({ kind: failed.kind, name: failed.name, path: file, user_id });

    settleDataBackupS3({ s3: result.error ? result : undefined });

    return result;
}
