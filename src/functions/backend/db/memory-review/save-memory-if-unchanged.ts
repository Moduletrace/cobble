import BunSQLite from "@moduletrace/bun-sqlite";
import type { MemoryScope } from "@/src/bots-queue/memory-review/memory-review-schema";
import assertPromptLength from "@/src/utils/assert-prompt-length";

type Params = {
    scope: MemoryScope;
    bot_id: number | string;
    user_id: number | string;
    workspace_id?: number | string | null;
    /**
     * The memory as it was read, which the new one was made from.
     */
    before: string;
    after: string;
};

/**
 * Saves a memory only while it still is what the caller read, so a save by
 * the bot or the user in between is never written over. Returns whether it
 * was saved. The caller checks access.
 */
export default async function saveMemoryIfUnchanged({
    scope,
    bot_id,
    user_id,
    workspace_id,
    before,
    after,
}: Params): Promise<boolean> {
    assertPromptLength({ label: "Memory", text: after });

    if (scope == "workspace" && !workspace_id) return false;

    const now = Date.now();

    if (scope == "core") {
        const saved = await BunSQLite.sql<{ id: number }>({
            sql: `UPDATE bots SET memory = ?, updated_at = ? WHERE id = ? AND COALESCE(memory, '') = ? RETURNING id`,
            values: [after, now, bot_id, before],
        });

        if (!saved.success) throw new Error(`Couldn't save the bot's memory: ${saved.error}`);

        return Boolean(saved.payload?.[0]);
    }

    const { table, column, owner } =
        scope == "user"
            ? { table: "bot_user_memories", column: "user_id", owner: user_id }
            : { table: "workspace_bots", column: "workspace_id", owner: workspace_id! };

    await BunSQLite.sql({
        sql: `INSERT OR IGNORE INTO ${table} (created_at, updated_at, bot_id, ${column}) VALUES (?, ?, ?, ?)`,
        values: [now, now, bot_id, owner],
    });

    const res = await BunSQLite.sql<{ id: number }>({
        sql: `UPDATE ${table} SET memory = ?, updated_at = ?
            WHERE bot_id = ? AND ${column} = ? AND COALESCE(memory, '') = ? RETURNING id`,
        values: [after, now, bot_id, owner, before],
    });

    if (!res.success) throw new Error(`Couldn't save the bot's memory: ${res.error}`);

    return Boolean(res.payload?.[0]);
}
