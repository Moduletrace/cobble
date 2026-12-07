import type { BUN_SQLITE_COBBLE_TASKS } from "@/db/types/db";
import BunSQLite from "@moduletrace/bun-sqlite";

type Params = {
    session_id?: number | string | null;
};

/**
 * The tracker task a session is the chat about (`bot_sessions.task_id`, set
 * when the user opened it from the task's Chat button), or null when the
 * session is about no one task or the task is gone.
 */
export default async function grabSessionTask({ session_id }: Params): Promise<BUN_SQLITE_COBBLE_TASKS | null> {
    if (!session_id) return null;

    const res = await BunSQLite.sql<BUN_SQLITE_COBBLE_TASKS>({
        sql: `SELECT t.* FROM bot_sessions s JOIN tasks t ON t.id = s.task_id WHERE s.id = ? LIMIT 1`,
        values: [Number(session_id)],
    });

    return res.payload?.[0] || null;
}
