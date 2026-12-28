import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOT_MEMORY_UPDATES, BunSQLiteTables } from "@/db/types/db";
import type { MemoryEdit } from "@/src/bots-queue/memory-review/memory-review-schema";

type Params = {
    user_id: number;
    bot_id: number;
    session_id: number;
    workspace_id?: number | null;
    /**
     * The bot message the review ends on, which shows the chip.
     */
    message_id: number;
    edits: MemoryEdit[];
};

/**
 * Keeps what a memory review saved, and ties it to the message whose chip
 * opens it. Returns its id.
 */
export default async function recordMemoryUpdate({
    user_id,
    bot_id,
    session_id,
    workspace_id,
    message_id,
    edits,
}: Params) {
    const res = await BunSQLite.insert<BUN_SQLITE_COBBLE_BOT_MEMORY_UPDATES, (typeof BunSQLiteTables)[number]>({
        table: "bot_memory_updates",
        data: [
            {
                edits: JSON.stringify(edits),
                user_id,
                bot_id,
                session_id,
                workspace_id: workspace_id || undefined,
            },
        ],
    });

    const id = Number(res.singleRes?.id || res.postInsertReturn?.insertId);

    if (!res.success || !id) throw new Error(`Couldn't record the memory update: ${res.msg}`);

    await BunSQLite.sql({
        sql: `UPDATE bot_messages SET memory_update_id = ? WHERE id = ?`,
        values: [id, message_id],
    });

    return id;
}
