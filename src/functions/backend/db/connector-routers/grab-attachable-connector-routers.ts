import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS } from "@/db/types/db";
import type { ConnectorRouterRecord } from "@/src/types";
import botConnectorRoutersSql from "@/src/utils/bot-connector-routers-sql";
import attachConnectorRouterDetails from "./attach-connector-router-details";

type Params = {
    user_id: number | string;
    bot_id: number | string;
    workspace_id?: number | string | null;
    connection_id: number | string;
};

/**
 * The routers of one connection a user could add to this bot from the
 * composer: switched on, and not already reaching the bot here.
 */
export default async function grabAttachableConnectorRouters({
    user_id,
    bot_id,
    workspace_id,
    connection_id,
}: Params): Promise<ConnectorRouterRecord[]> {
    const reach = botConnectorRoutersSql({ bot_id, user_id, workspace_id });
    const rows =
        (
            await BunSQLite.sql<BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS>({
                sql: `SELECT * FROM connector_routers
                    WHERE connection_id = ? AND enabled = 1
                    AND id NOT IN (SELECT id FROM (${reach.sql}))
                    ORDER BY name COLLATE NOCASE ASC`,
                values: [Number(connection_id), ...reach.values],
            })
        ).payload || [];

    return attachConnectorRouterDetails({ rows, user_id });
}
