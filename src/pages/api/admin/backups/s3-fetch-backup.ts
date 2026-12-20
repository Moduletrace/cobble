import { startDataBackupRun } from "@/src/functions/backend/backups/data-backup-run";
import fetchS3Backup from "@/src/functions/backend/backups/s3/fetch-s3-backup";
import s3AdminRoute from "@/src/functions/backend/s3/s3-admin-route";
import { S3BackupRequestSchema } from "@/src/schemas/s3-bucket-schema";
import type { DataBackupRun } from "@/src/types";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Downloads a backup from the primary bucket into the local list. It can
 * outlast a request, so it runs like any backup and the page polls it. The
 * restore is a separate step, from the local list.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<DataBackupRun>> = async ({ req, body }) =>
    s3AdminRoute<typeof S3BackupRequestSchema, DataBackupRun>({
        req,
        body,
        method: "POST",
        schema: S3BackupRequestSchema,
        run: async ({ data }) => ({
            singleRes: startDataBackupRun({
                kind: "s3_fetch",
                task: () => fetchS3Backup({ kind: data.kind, name: data.name }),
            }),
        }),
    });
