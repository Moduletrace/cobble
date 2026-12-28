import BunSQLite from "@moduletrace/bun-sqlite";
import reviewSessionMemory from "@/src/bots-queue/memory-review/review-session-memory";
import { MemoryReviewData } from "@/src/data/memory-review-data";
import grabDueMemoryReviews from "@/src/functions/backend/db/memory-review/grab-due-memory-reviews";
import grabMemoryReviewSetting from "@/src/functions/backend/db/app-settings/grab-memory-review-setting";
import { logError } from "@/src/functions/backend/logger";

/**
 * Reads the conversations that went quiet for something worth remembering
 * (`reviewSessionMemory`), one after another: each may change a memory the
 * next one reads. One that fails is tried again on the next run until it
 * has been quiet for `MemoryReviewData.RetryMs`, then left. Nothing is read
 * while the install has it turned off (Settings > General, Memory).
 */
export default async function cronReviewMemories() {
    if (!(await grabMemoryReviewSetting()).enabled) return;

    for (const session of await grabDueMemoryReviews()) {
        try {
            await reviewSessionMemory({ session });
        } catch (error: unknown) {
            if (Date.now() - Number(session.quiet_since) < MemoryReviewData.RetryMs) continue;

            await BunSQLite.sql({
                sql: `UPDATE bot_sessions SET memory_reviewed_message_id =
                    (SELECT MAX(id) FROM bot_messages WHERE session_id = bot_sessions.id) WHERE id = ?`,
                values: [session.id],
            });
            await logError({ title: `Memory review of session #${session.id} given up`, error });
        }
    }
}
