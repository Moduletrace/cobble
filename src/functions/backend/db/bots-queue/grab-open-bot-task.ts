import BunSQLite from "@moduletrace/bun-sqlite";
import openBotTaskSql from "./open-bot-task-sql";

type Params = Parameters<typeof openBotTaskSql>[0];

/**
 * The bot's latest task in this session that's still queued or working
 * (with this title, on this computer, when given), if any, so the same
 * work isn't started twice. The run asking (`exclude_job_id`) is never its
 * own obstacle.
 */
export default async function grabOpenBotTask(params: Params) {
    const res = await BunSQLite.sql<{ id: number; status: string; title: string | null }>(openBotTaskSql(params));

    return res.payload?.[0] || null;
}
