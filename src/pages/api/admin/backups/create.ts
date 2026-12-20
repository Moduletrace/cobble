import grabSuperAdminUser from "@/src/functions/backend/backups/grab-super-admin-user";
import createDbBackup from "@/src/functions/backend/backups/create-db-backup";
import resolveDbBackupPath from "@/src/functions/backend/backups/resolve-db-backup-path";
import { noteDataBackupS3, startDataBackupRun } from "@/src/functions/backend/backups/data-backup-run";
import uploadBackupToS3 from "@/src/functions/backend/backups/s3/upload-backup-to-s3";
import logEvent, { grabRequestIP, logError } from "@/src/functions/backend/logger";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { DataBackupRun } from "@/src/types";
import type {
    APIResponseObject,
    BunextAPIRouteHandler,
} from "@moduletrace/bunext/types";

export const handler: BunextAPIRouteHandler<
    APIResponseObject<DataBackupRun>
> = async ({ req }) => {
    if (req.method !== "POST") return { success: false, msg: "Method not allowed" };
    const user = await grabSuperAdminUser({ req });

    if (!user?.id) {
        return {
            success: false,
            msg: `Unauthorized`,
        };
    }

    const ip_address = grabRequestIP(req);

    try {
        const run = startDataBackupRun({
            kind: "db_backup",
            task: async () => {
                try {
                    const backup = await createDbBackup();

                    await logEvent({
                        title: "Database backup created",
                        category: "system",
                        user_id: user.id,
                        plain_text: `User #${user.id} created a database backup (${backup.name}).`,
                        metadata: { backup_name: backup.name },
                        ip_address,
                    });

                    noteDataBackupS3({
                        s3: await uploadBackupToS3({
                            kind: "db",
                            name: backup.name,
                            path: resolveDbBackupPath({ backup_name: backup.name }),
                            user_id: user.id,
                        }),
                    });

                    return backup.name;
                } catch (error: any) {
                    await logError({
                        title: "Database backup failed",
                        error,
                        user_id: user.id,
                        ip_address,
                    });

                    throw error;
                }
            },
        });

        return {
            success: true,
            singleRes: run,
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
