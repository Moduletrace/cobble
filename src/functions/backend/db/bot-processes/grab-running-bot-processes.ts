import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";

type Params = {
    bot_id: number | string;
    user_id: number | string;
};

/**
 * A bot's background processes still running for a user, wherever it started
 * them, oldest first.
 */
export default async function grabRunningBotProcesses({ bot_id, user_id }: Params) {
    return (
        (
            await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_PROCESSES>({
                sql: `SELECT * FROM bot_processes WHERE bot_id = ? AND user_id = ? AND status = 'running' ORDER BY id ASC`,
                values: [Number(bot_id), Number(user_id)],
            })
        ).payload || []
    );
}
