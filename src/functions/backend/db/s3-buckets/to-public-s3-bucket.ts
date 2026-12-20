import type { BUN_SQLITE_COBBLE_S3_BUCKETS } from "@/db/types/db";
import type { PublicS3Bucket } from "@/src/types";

type Params = {
    row: BUN_SQLITE_COBBLE_S3_BUCKETS;
    bots?: PublicS3Bucket["bots"];
    workspaces?: PublicS3Bucket["workspaces"];
};

/**
 * A bucket row without its secret key.
 */
export default function toPublicS3Bucket({ row, bots = [], workspaces = [] }: Params): PublicS3Bucket {
    return {
        id: Number(row.id),
        title: row.title || row.bucket || "",
        provider: (row.provider || "aws") as PublicS3Bucket["provider"],
        endpoint: row.endpoint || "",
        region: row.region || "",
        bucket: row.bucket || "",
        access_key_id: row.access_key_id || "",
        is_primary: Boolean(row.is_primary),
        enabled: Boolean(row.enabled),
        backups_enabled: Boolean(row.backups_enabled),
        backups_keep: Number(row.backups_keep) || 0,
        move_status: (row.move_status || "idle") as PublicS3Bucket["move_status"],
        move_to: row.move_to || null,
        move_error: row.move_error || null,
        created_at: Number(row.created_at) || undefined,
        updated_at: Number(row.updated_at) || undefined,
        bots,
        workspaces,
    };
}
