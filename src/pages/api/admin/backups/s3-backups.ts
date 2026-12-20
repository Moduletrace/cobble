import listS3Backups from "@/src/functions/backend/backups/s3/list-s3-backups";
import s3AdminRoute from "@/src/functions/backend/s3/s3-admin-route";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * The backups kept in the primary S3 bucket.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<Record<string, unknown>>> = async ({ req, body }) =>
    s3AdminRoute({
        req,
        body,
        method: "GET",
        run: async () => ({ singleRes: await listS3Backups() }),
    });
