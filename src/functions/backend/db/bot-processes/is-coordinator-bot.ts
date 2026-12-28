import BunSQLite from "@moduletrace/bun-sqlite";

/**
 * Whether a bot is the coordinator, which works on a computer as its user
 * rather than an account of its own.
 */
export default async function isCoordinatorBot({ bot_id }: { bot_id: number }) {
    const res = await BunSQLite.sql<{ kind: string }>({ sql: `SELECT kind FROM bots WHERE id = ? LIMIT 1`, values: [bot_id] });

    return res.payload?.[0]?.kind == "coordinator";
}
