import type {
    BUN_SQLITE_COBBLE_BOT_SESSIONS,
    BUN_SQLITE_COBBLE_TASKS,
} from "@/db/types/db";
import BunSQLite from "@moduletrace/bun-sqlite";
import { AppData } from "@/src/data/app-data";
import createBotSession from "./create-bot-session";
import visibleSessionSql from "./visible-session-sql";

type Params = {
    task: BUN_SQLITE_COBBLE_TASKS;
    user_id: number | string;
    /**
     * The bot to chat with: the task's own, or for a workspace-wide task the
     * one the user picked there.
     */
    bot_id: number | string;
};

/**
 * The session a user chats about one task in, with one bot: the newest
 * thread of that task in the user's conversation with the bot where the
 * task lives (its workspace, else the bot's own chat), or a new one titled
 * after the task. Started closed: opening it with `?session_id=` reopens it,
 * like any other session. A thread carried into a new session hands the task
 * on to it (`carryOverBotSession`), and the newest one wins. Returns its id.
 */
export default async function ensureTaskSession({ task, user_id, bot_id }: Params): Promise<number> {
    const workspace_id = Number(task.workspace_id) || null;

    const res = await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_SESSIONS>({
        sql: `SELECT s.* FROM bot_sessions s
            WHERE s.task_id = ? AND s.user_id = ? AND s.bot_id = ? AND s.workspace_id IS ? AND ${visibleSessionSql({ alias: "s" })}
            ORDER BY s.id DESC LIMIT 1`,
        values: [Number(task.id), Number(user_id), Number(bot_id), workspace_id],
    });

    const found = res.payload?.[0];

    if (found?.id) return Number(found.id);

    const title = `Task #${task.id}: ${task.title || "Untitled"}`
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, AppData.BotSessionTitleMaxChars);

    const session = await createBotSession({
        user_id,
        bot_id,
        workspace_id,
        status: "closed",
        task_id: Number(task.id),
        title,
    });

    return Number(session.id);
}
