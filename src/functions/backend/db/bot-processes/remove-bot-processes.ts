import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import stopBotProcess from "./stop-bot-process";

/**
 * Whose processes go: a deleted bot's or user's, or a computer's (its container
 * is already gone, and them with it).
 */
type Params = { bot_id: number | string } | { user_id: number | string } | { computer_id: number | string };

/**
 * Stops the running background processes of something being deleted and
 * removes their rows: with those gone nothing would know to stop them.
 * Never throws (a computer that's down has nothing running).
 */
export default async function removeBotProcesses(params: Params) {
    const [column, id] = Object.entries(params)[0] as ["bot_id" | "user_id" | "computer_id", number | string];

    if (column != "computer_id") {
        const running =
            (
                await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_PROCESSES>({
                    sql: `SELECT * FROM bot_processes WHERE ${column} = ? AND status = 'running'`,
                    values: [Number(id)],
                })
            ).payload || [];

        await Promise.all(running.map((process) => stopBotProcess({ process, stopped_by: "bot" }).catch(() => null)));
    }

    await BunSQLite.sql({ sql: `DELETE FROM bot_processes WHERE ${column} = ?`, values: [Number(id)] });
}
