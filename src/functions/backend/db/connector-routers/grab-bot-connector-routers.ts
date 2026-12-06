import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS } from "@/db/types/db";
import type { BotConnectorRouterEntry } from "@/src/types";
import botConnectorRoutersSql from "@/src/utils/bot-connector-routers-sql";
import attachConnectorRouterDetails from "./attach-connector-router-details";

type Params = {
    user_id: number | string;
    bot_id: number | string;
    workspace_id?: number | string | null;
};

type RouterRow = BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS & { connection_name?: string };

/**
 * The routers a conversation's bot reaches for this user, for the
 * composer's Connectors section: the install's, this workspace's and the
 * user's own attachment, each saying which.
 */
export default async function grabBotConnectorRouters({
    user_id,
    bot_id,
    workspace_id,
}: Params): Promise<BotConnectorRouterEntry[]> {
    const reach = botConnectorRoutersSql({ bot_id, user_id, workspace_id });
    const rows =
        (
            await BunSQLite.sql<RouterRow>({
                sql: `SELECT r.*, cc.name AS connection_name
                    FROM (${reach.sql}) r JOIN connector_connections cc ON cc.id = r.connection_id`,
                values: reach.values,
            })
        ).payload || [];

    if (!rows.length) return [];

    const routers = await attachConnectorRouterDetails({ rows, user_id });

    return routers.map((router, index): BotConnectorRouterEntry => {
        const on_bot = router.bot_ids.includes(Number(bot_id));
        const via = router.all_bots
            ? "global"
            : workspace_id && router.workspace_ids.includes(Number(workspace_id))
              ? "workspace"
              : "bot";

        return {
            router,
            connection_name: rows[index]?.connection_name || "",
            via,
            removable: on_bot,
        };
    });
}
