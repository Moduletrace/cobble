import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOT_MEMORY_UPDATES } from "@/db/types/db";
import type { BotMemoryUpdateEdit } from "@/src/types";
import AppError from "@/src/utils/app-error";

type Params = {
    memory_update_id: number | string;
    user_id: number | string;
};

/**
 * What a memory review saved, only for the user whose conversation it was.
 */
export default async function grabMemoryUpdate({ memory_update_id, user_id }: Params) {
    const row = (
        await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_MEMORY_UPDATES>({
            sql: `SELECT * FROM bot_memory_updates WHERE id = ? AND user_id = ? LIMIT 1`,
            values: [memory_update_id, user_id],
        })
    ).payload?.[0];

    if (!row?.id) throw new AppError(`This memory update isn't available.`);

    return { row, edits: JSON.parse(row.edits || "[]") as BotMemoryUpdateEdit[] };
}
