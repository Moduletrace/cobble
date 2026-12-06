import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS } from "@/db/types/db";
import type { ConnectorRoutersPayload } from "@/src/types";
import grabCrewRole from "../access/grab-crew-role";
import attachConnectorRouterDetails from "./attach-connector-router-details";
import grabRouterAppChoices from "./grab-router-app-choices";

type Params = {
    connection_id: number | string;
    /**
     * The viewer: their own bot attachments are read, and a super admin also
     * gets the apps a router may pick.
     */
    user_id: number | string;
};

/**
 * One connection's routers for its page's Routers tab.
 */
export default async function grabConnectorRouters({ connection_id, user_id }: Params): Promise<ConnectorRoutersPayload> {
    const rows =
        (
            await BunSQLite.sql<BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS>({
                sql: `SELECT * FROM connector_routers WHERE connection_id = ? ORDER BY name COLLATE NOCASE ASC, id ASC`,
                values: [Number(connection_id)],
            })
        ).payload || [];
    const role = await grabCrewRole({ user_id });

    return {
        routers: await attachConnectorRouterDetails({ rows, user_id }),
        choices: role == "super_admin" ? await grabRouterAppChoices({ connection_id }) : [],
    };
}
