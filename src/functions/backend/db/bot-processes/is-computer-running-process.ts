import BunSQLite from "@moduletrace/bun-sqlite";

/**
 * Whether a bot's background process runs on the computer, so nothing may
 * recreate its container.
 */
export default async function isComputerRunningProcess({ computer_id }: { computer_id: number | string }) {
    const res = await BunSQLite.sql<{ id: number }>({
        sql: `SELECT id FROM bot_processes WHERE computer_id = ? AND status = 'running' LIMIT 1`,
        values: [Number(computer_id)],
    });

    return Boolean(res.payload?.[0]);
}
