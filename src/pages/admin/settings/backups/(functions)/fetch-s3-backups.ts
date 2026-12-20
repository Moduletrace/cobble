import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import type { S3Backup } from "@/src/functions/backend/backups/s3/list-s3-backups";

export type S3BackupsView = { bucket: string | null; backups: S3Backup[] };

/**
 * The backups kept in the primary S3 bucket.
 */
export default async function fetchS3Backups() {
    return await fetchApi<Record<string, never>, APIResponseObject<S3BackupsView>>(`/api/admin/backups/s3-backups`, {
        method: "GET",
    });
}
