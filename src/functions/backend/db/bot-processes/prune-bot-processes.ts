import BunSQLite from "@moduletrace/bun-sqlite";
import { BotProcessData } from "@/src/data/bot-process-data";

/**
 * Deletes ended background processes past `BotProcessData.KeepDays`. What
 * they came to stays in their conversations.
 */
export default async function pruneBotProcesses() {
    const res = await BunSQLite.sql<{ id: number }>({
        sql: `DELETE FROM bot_processes WHERE status <> 'running' AND finished_at < ? RETURNING id`,
        values: [Date.now() - BotProcessData.KeepDays * 24 * 60 * 60 * 1000],
    });

    return { deleted: res.payload?.length || 0 };
}
