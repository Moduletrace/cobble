import retryS3BackupUpload from "@/src/functions/backend/backups/s3/retry-s3-backup-upload";
import AppError from "@/src/utils/app-error";
import s3AdminRoute from "@/src/functions/backend/s3/s3-admin-route";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Sends the last backup to the primary bucket again, after its first try
 * failed. Fails with the new reason when it fails again.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<Record<string, unknown>>> = async ({ req, body }) =>
    s3AdminRoute({
        req,
        body,
        method: "POST",
        run: async ({ user_id }) => {
            const result = await retryS3BackupUpload({ user_id });

            if (result.error) throw new AppError(result.error);

            return { msg: `Sent to ${result.bucket}.` };
        },
    });
