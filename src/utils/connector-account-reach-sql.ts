type Params = {
    workspace_id?: number | string | null;
};

/**
 * The extra account clause a workspace brings: a connector given to a
 * workspace, or an app of a router given to it with every account
 * (`all_accounts`), reaches everyone working in it, so every connected
 * account of that connector does too, whoever connected it. A router that
 * picked its accounts brings only those, through `grabRunConnectors`. Empty outside a workspace, and the global scope brings no
 * accounts (only the workspace grant does).
 */
export default function connectorAccountReachSql({ workspace_id }: Params): { sql: string; values: number[] } {
    if (!workspace_id) return { sql: "", values: [] };

    return {
        sql: `OR EXISTS (SELECT 1 FROM workspace_connectors wc WHERE wc.connector_id = a.connector_id AND wc.workspace_id = ?)
            OR EXISTS (
                SELECT 1 FROM workspace_connector_routers wr
                JOIN connector_routers r ON r.id = wr.router_id AND r.enabled = 1
                JOIN connector_router_apps ra ON ra.router_id = wr.router_id
                WHERE ra.connector_id = a.connector_id AND ra.all_accounts = 1 AND wr.workspace_id = ?
            )`,
        values: [Number(workspace_id), Number(workspace_id)],
    };
}
