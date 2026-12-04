type Params = {
    /**
     * Rows touched after this (Unix ms) are left alone: a run being queued
     * creates its row before its job.
     */
    before: number;
};

/**
 * Closes every `bot_tasks` row still `active` with no open job behind it.
 * A failed run closes its own row now (`notifyBotJobFailed`), but rows
 * from before that stayed `active` for months (production: a Morning
 * Digest run failed on Nov 20 and a row from Oct 23 whose job was long
 * pruned), and an active row keeps its conversation polling for progress
 * that never comes.
 */
export default function closeOrphanBotTasksSql({ before }: Params) {
    return {
        sql: `UPDATE bot_tasks SET status = 'done', updated_at = ?
            WHERE status = 'active' AND updated_at < ?
            AND NOT EXISTS (
                SELECT 1 FROM bots_queue q
                WHERE q.task_id = bot_tasks.id AND q.status IN ('pending', 'processing')
            )`,
        values: [Date.now(), before],
    };
}
