import BunSQLite from "@moduletrace/bun-sqlite";
import type { SaveConnectorRouterAccessRequest } from "@/src/schemas/connector-schema";
import assertSuperAdmin from "../access/assert-super-admin";
import grabConnectorRouter from "./grab-connector-router";

type Params = {
    user_id: number | string;
    data: SaveConnectorRouterAccessRequest;
};

/**
 * Makes a router reach every bot, or gives it to these workspaces. A super
 * admin's alone, as for an app: a bot attachment is a person's own and goes
 * through `setBotConnectorRouter`.
 */
export default async function setConnectorRouterAccess({ user_id, data }: Params) {
    await assertSuperAdmin({ user_id });

    const router = await grabConnectorRouter({ router_id: data.router_id });
    const now = Date.now();

    await BunSQLite.sql({ sql: `DELETE FROM workspace_connector_routers WHERE router_id = ?`, values: [router.id] });

    for (const workspace_id of new Set(data.workspace_ids)) {
        await BunSQLite.sql({
            sql: `INSERT OR IGNORE INTO workspace_connector_routers (created_at, updated_at, workspace_id, router_id)
                SELECT ?, ?, id, ? FROM workspaces WHERE id = ?`,
            values: [now, now, router.id, workspace_id],
        });
    }

    await BunSQLite.sql({
        sql: `UPDATE connector_routers SET all_bots = ?, updated_at = ? WHERE id = ?`,
        values: [data.all_bots === undefined ? (router.all_bots ? 1 : 0) : data.all_bots ? 1 : 0, now, router.id],
    });

    return grabConnectorRouter({ router_id: router.id, user_id });
}
