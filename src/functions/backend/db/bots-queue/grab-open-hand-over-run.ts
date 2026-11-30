import BunSQLite from "@moduletrace/bun-sqlite";

type Params = {
    user_id: number | string;
    bot_id: number | string;
    /**
     * The tracker task being handed over: one run of it at a time, whichever
     * session it opened.
     */
    tracker_task_id?: number | string | null;
    /**
     * A new brief's title and the conversation it was handed over from: the
     * same work handed over twice from there.
     */
    title?: string;
    requested_by_session_id?: number | string | null;
};

/**
 * The bot's open run of work already handed to it, if any. Every started
 * hand-over opens a session of its own, so the per-session check
 * (`grabOpenBotTask`) would never see the first one: this reads every
 * session of the user's with that bot.
 */
export default async function grabOpenHandOverRun({
    user_id,
    bot_id,
    tracker_task_id,
    title,
    requested_by_session_id,
}: Params) {
    const task_id = Number(tracker_task_id) || 0;
    const from = Number(requested_by_session_id) || 0;

    if (!task_id && !(title && from)) return null;

    const match = [
        task_id ? `json_extract(COALESCE(params, '{}'), '$.tracker_task_id') = ?` : "",
        title && from ? `(requested_by_session_id = ? AND lower(trim(title)) = lower(trim(?)))` : "",
    ]
        .filter(Boolean)
        .join(" OR ");

    const res = await BunSQLite.sql<{ id: number; status: string; title: string | null }>({
        sql: `SELECT id, status, title FROM bots_queue
            WHERE bot_id = ? AND kind = 'task' AND status IN ('pending', 'processing')
                AND session_id IN (SELECT id FROM bot_sessions WHERE user_id = ? AND bot_id = ?)
                AND (${match})
            ORDER BY id DESC LIMIT 1`,
        values: [
            Number(bot_id),
            Number(user_id),
            Number(bot_id),
            ...(task_id ? [task_id] : []),
            ...(title && from ? [from, title] : []),
        ],
    });

    return res.payload?.[0] || null;
}
