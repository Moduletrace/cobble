import type { BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS } from "@/db/types/db";
import type { ConnectorRouterApp, ConnectorRouterRecord } from "@/src/types";

type Params = {
    row: BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS;
    apps?: ConnectorRouterApp[];
    workspace_ids?: number[];
    bot_ids?: number[];
};

/**
 * A `connector_routers` row as the app reads it, with what is read beside it.
 */
export default function parseConnectorRouterRow({
    row,
    apps = [],
    workspace_ids = [],
    bot_ids = [],
}: Params): ConnectorRouterRecord {
    return {
        id: Number(row.id),
        connection_id: Number(row.connection_id),
        name: row.name || "",
        slug: row.slug || "",
        description: row.description || "",
        all_bots: row.all_bots == 1,
        enabled: row.enabled != 0,
        user_id: Number(row.user_id),
        apps,
        workspace_ids,
        bot_ids,
    };
}
