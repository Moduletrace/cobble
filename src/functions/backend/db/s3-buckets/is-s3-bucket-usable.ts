import type { BUN_SQLITE_COBBLE_S3_BUCKETS } from "@/db/types/db";

type Params = {
    row: Pick<BUN_SQLITE_COBBLE_S3_BUCKETS, "enabled" | "move_status">;
};

/**
 * Whether anything may read or write the bucket now: it's on and no rename
 * is copying it (the copy would miss whatever was written meanwhile). A
 * failed rename leaves the old bucket as it was, so it stays usable.
 */
export default function isS3BucketUsable({ row }: Params) {
    return Boolean(row.enabled) && row.move_status != "copying";
}
