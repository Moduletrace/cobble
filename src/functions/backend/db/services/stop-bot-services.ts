import BunSQLite from "@moduletrace/bun-sqlite";
import syncServices from "./sync-services";

type Params = {
    bot_id: number | string;
};

/**
 * Stops every service a bot runs and removes them, before the bot is
 * deleted: once its rows were gone no check would know to stop their
 * processes. Never throws (a computer that's down has nothing running).
 */
export default async function stopBotServices({ bot_id }: Params) {
    const rows =
        (
            await BunSQLite.sql<{ id: number; computer_id: number }>({
                sql: `SELECT id, computer_id FROM services WHERE bot_id = ?`,
                values: [Number(bot_id)],
            })
        ).payload || [];

    if (!rows.length) return;

    await BunSQLite.sql({ sql: `UPDATE services SET enabled = 0 WHERE bot_id = ?`, values: [Number(bot_id)] });

    for (const computer_id of new Set(rows.map((row) => Number(row.computer_id)))) {
        await syncServices({
            computer_id,
            forget_ids: rows.filter((row) => Number(row.computer_id) == computer_id).map((row) => Number(row.id)),
        }).catch(() => null);
    }

    await BunSQLite.sql({ sql: `DELETE FROM services WHERE bot_id = ?`, values: [Number(bot_id)] });
}
