import BunSQLite from "@moduletrace/bun-sqlite";
import { MemoryReviewData } from "@/src/data/memory-review-data";
import dueMemoryReviewsSql from "./due-memory-reviews-sql";

export type DueMemoryReview = {
    id: number;
    user_id: number;
    bot_id: number;
    workspace_id: number | null;
    memory_reviewed_message_id: number | null;
    quiet_since: number;
};

export default async function grabDueMemoryReviews() {
    const res = await BunSQLite.sql<DueMemoryReview>(
        dueMemoryReviewsSql({ now: Date.now(), limit: MemoryReviewData.PerSweep }),
    );

    if (!res.success) throw new Error(`Couldn't read the conversations to review: ${res.error}`);

    return res.payload || [];
}
