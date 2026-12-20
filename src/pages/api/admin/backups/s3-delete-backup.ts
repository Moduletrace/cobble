import deleteS3Backup from "@/src/functions/backend/backups/s3/delete-s3-backup";
import s3AdminRoute from "@/src/functions/backend/s3/s3-admin-route";
import { S3BackupRequestSchema } from "@/src/schemas/s3-bucket-schema";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Deletes a backup from the primary bucket. The copy on this machine, if
 * there is one, stays.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<Record<string, unknown>>> = async ({ req, body }) =>
    s3AdminRoute({
        req,
        body,
        method: "POST",
        schema: S3BackupRequestSchema,
        run: async ({ data }) => {
            await deleteS3Backup({ kind: data.kind, name: data.name });
        },
    });
