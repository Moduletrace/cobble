import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import AppError from "@/src/utils/app-error";

type Params = {
    process_id: number | string;
    /**
     * Only this user's: a process belongs to the user its run was for.
     */
    user_id: number | string;
    bot_id?: number | string;
};

/**
 * One of a user's background processes. Throws when it isn't theirs.
 */
export default async function grabBotProcess({ process_id, user_id, bot_id }: Params) {
    const process = (
        await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_PROCESSES>({
            sql: `SELECT * FROM bot_processes WHERE id = ? AND user_id = ? LIMIT 1`,
            values: [Number(process_id), Number(user_id)],
        })
    ).payload?.[0];

    if (!process?.id || (bot_id && Number(process.bot_id) != Number(bot_id))) {
        throw new AppError(`There is no background process #${process_id} here.`);
    }

    return process;
}
