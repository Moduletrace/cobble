import { settleDataBackupS3 } from "@/src/functions/backend/backups/data-backup-run";
import s3AdminRoute from "@/src/functions/backend/s3/s3-admin-route";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Clears the notice that the last backup couldn't be sent to S3. The backup
 * on this machine is untouched.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<Record<string, unknown>>> = async ({ req, body }) =>
    s3AdminRoute({
        req,
        body,
        method: "POST",
        run: async () => {
            settleDataBackupS3({});
        },
    });
