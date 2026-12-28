import BunSQLite from "@moduletrace/bun-sqlite";

type Params = {
    computer_id: number | string;
};

/**
 * Whether a bot's run is working on the computer right now, so its browser
 * may be in use. A background process left running there doesn't count
 * (`isComputerBusy`, for what would pull the container away, does).
 */
export default async function hasComputerJob({ computer_id }: Params) {
    const res = await BunSQLite.sql<{ id: number }>({
        sql: `SELECT id FROM bots_queue WHERE computer_id = ? AND status = 'processing' LIMIT 1`,
        values: [computer_id],
    });

    return Boolean(res.payload?.[0]);
}
