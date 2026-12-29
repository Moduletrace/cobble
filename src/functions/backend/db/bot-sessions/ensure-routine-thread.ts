import type {
    BUN_SQLITE_COBBLE_BOT_SESSIONS,
    BUN_SQLITE_COBBLE_CRON_JOBS,
} from "@/db/types/db";
import BunSQLite from "@moduletrace/bun-sqlite";
import createBotSession from "./create-bot-session";

type Params = {
    cron_job: BUN_SQLITE_COBBLE_CRON_JOBS;
};

/**
 * The newest thread of a routine with the bot that has it, where it runs, or
 * a new one titled after it. Started closed: a run activates it
 * (`ensureRoutineSession`), and opening it with `?session_id=` reopens it,
 * like any other session.
 */
export default async function ensureRoutineThread({ cron_job }: Params): Promise<BUN_SQLITE_COBBLE_BOT_SESSIONS> {
    const user_id = cron_job.user_id!;
    const bot_id = Number(cron_job.bot_id);
    const workspace_id = Number(cron_job.workspace_id) || null;

    const res = await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_SESSIONS>({
        sql: `SELECT s.* FROM bot_sessions s
            WHERE s.routine_id = ? AND s.user_id = ? AND s.bot_id = ? AND s.workspace_id IS ?
            ORDER BY s.id DESC LIMIT 1`,
        values: [cron_job.id!, user_id, bot_id, workspace_id],
    });

    const found = res.payload?.[0];

    if (found?.id) return found;

    return await createBotSession({
        user_id,
        bot_id,
        workspace_id,
        status: "closed",
        routine_id: Number(cron_job.id!),
        title: cron_job.title || "Scheduled task",
    });
}
