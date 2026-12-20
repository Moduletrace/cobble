import type { BUN_SQLITE_COBBLE_S3_BUCKETS } from "@/db/types/db";
import { S3Areas, type S3Area } from "@/src/dict/s3-dict";
import type { StorageScope } from "@/src/utils/storage-access";
import AppError from "@/src/utils/app-error";
import resolveS3Key from "@/src/utils/s3/resolve-s3-key";

export type S3ToolContext = {
    user_id: number | string;
    bot_id: number | string;
    workspace_id?: number | string | null;
    /**
     * The coordinator works in the whole bucket (never `backups/`).
     */
    is_coordinator: boolean;
    /**
     * The buckets this run reaches, the primary first.
     */
    buckets: BUN_SQLITE_COBBLE_S3_BUCKETS[];
    /**
     * The bot's own files, where `s3_download` saves and `s3_write` reads.
     */
    scopes: StorageScope[];
};

/**
 * The bucket a call means: the one named (by its bucket name, its title or
 * its id), else the primary one when the run reaches it, else the only one.
 */
export function pickS3Bucket({ context, name }: { context: S3ToolContext; name?: string | number | null }) {
    const wanted = String(name ?? "").trim().toLowerCase();

    if (wanted) {
        const found = context.buckets.find(
            (bucket) =>
                String(bucket.id) == wanted ||
                bucket.bucket?.toLowerCase() == wanted ||
                bucket.title?.toLowerCase() == wanted,
        );

        if (!found) {
            throw new AppError(
                `You don't have a bucket called "${name}". Yours: ${context.buckets.map((b) => b.bucket).join(", ")}.`,
            );
        }

        return found;
    }

    const primary = context.buckets.find((bucket) => bucket.is_primary);

    if (primary) return primary;
    if (context.buckets.length == 1) return context.buckets[0]!;

    throw new AppError(`Say which bucket: ${context.buckets.map((b) => b.bucket).join(", ")}.`);
}

/**
 * The key for a call's `area` and `path` (see `resolveS3Key`).
 */
export function s3KeyFor({ context, area, path }: { context: S3ToolContext; area?: S3Area; path?: string }) {
    return resolveS3Key({
        area: area || "own",
        bot_id: context.bot_id,
        workspace_id: context.workspace_id,
        path,
        whole_bucket: context.is_coordinator,
    });
}

export const S3AreaDescription = `Where in the bucket: "own" (your own folder, the default), "workspace" (the workspace's shared folder, only while working in one) or "bucket" (the whole bucket, the coordinator only). Paths are relative to the area.`;

export { S3Areas };
