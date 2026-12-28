import { MemoryReviewData } from "@/src/data/memory-review-data";

/**
 * The conversations whose memory review is due, the longest quiet first: no
 * message for `MemoryReviewData.QuietMs`, with something the user wrote and the
 * bot answered since the last review. Left out: hook, routine and crew
 * request threads, and any while that bot works for that user, since a
 * run holding the memory it started with could save over the review's.
 */
export default function dueMemoryReviewsSql({ now, limit }: { now: number; limit: number }) {
    const since = now - MemoryReviewData.MaxAgeMs;
    const unread = `m.session_id = s.id AND m.id > COALESCE(s.memory_reviewed_message_id, 0) AND m.created_at > ?`;

    return {
        sql: `SELECT s.id, s.user_id, s.bot_id, s.workspace_id, s.memory_reviewed_message_id,
                (SELECT MAX(m.created_at) FROM bot_messages m WHERE m.session_id = s.id) AS quiet_since
            FROM bot_sessions s
            WHERE s.user_id IS NOT NULL AND s.hook_id IS NULL AND s.routine_id IS NULL AND s.ask_id IS NULL
            AND EXISTS (SELECT 1 FROM bot_messages m WHERE ${unread} AND m.author = 'user'
                AND COALESCE(m.plan_mode, 0) = 0 AND m.from_ask_id IS NULL
                AND m.from_install_request_id IS NULL AND m.from_coordinator_request_id IS NULL AND m.from_process_id IS NULL)
            AND EXISTS (SELECT 1 FROM bot_messages m WHERE ${unread} AND m.author = 'bot')
            AND NOT EXISTS (SELECT 1 FROM bot_messages m WHERE m.session_id = s.id AND m.created_at > ?)
            AND NOT EXISTS (SELECT 1 FROM bots_queue q JOIN bot_sessions qs ON qs.id = q.session_id
                WHERE q.bot_id = s.bot_id AND qs.user_id = s.user_id AND q.status IN ('pending', 'processing'))
            ORDER BY quiet_since ASC LIMIT ?`,
        values: [since, since, now - MemoryReviewData.QuietMs, limit],
    };
}
