import BunSQLite from "@moduletrace/bun-sqlite";

/**
 * The rows of these routers, children first: shared with deleting a whole
 * connection.
 */
export default async function deleteConnectorRouterRows({ router_ids }: { router_ids: number[] }) {
    if (!router_ids.length) return;

    const placeholders = router_ids.map(() => "?").join(", ");

    for (const table of ["connector_router_accounts", "connector_router_apps", "bot_connector_routers", "workspace_connector_routers"]) {
        await BunSQLite.sql({ sql: `DELETE FROM ${table} WHERE router_id IN (${placeholders})`, values: router_ids });
    }

    await BunSQLite.sql({ sql: `DELETE FROM connector_routers WHERE id IN (${placeholders})`, values: router_ids });
}
