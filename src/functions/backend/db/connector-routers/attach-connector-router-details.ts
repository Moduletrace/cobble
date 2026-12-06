import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS } from "@/db/types/db";
import type { ConnectorRouterApp, ConnectorRouterRecord } from "@/src/types";
import grabRouterAccounts from "./grab-router-accounts";
import parseConnectorRouterRow from "./parse-connector-router-row";

type Params = {
    rows: BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS[];
    /**
     * Whose own bot attachments to read. Left out, none are read.
     */
    user_id?: number | string;
};

/**
 * Router rows with their apps (each with how many connected accounts it
 * has), the workspaces they are given to and the viewer's own bots.
 */
export default async function attachConnectorRouterDetails({ rows, user_id }: Params): Promise<ConnectorRouterRecord[]> {
    if (!rows.length) return [];

    const ids = rows.map((row) => Number(row.id));
    const placeholders = ids.map(() => "?").join(", ");

    const [apps, workspaces, bots, picked] = await Promise.all([
        BunSQLite.sql<Omit<ConnectorRouterApp, "all_accounts"> & { router_id: number; all_accounts: number }>({
            sql: `SELECT ra.router_id, ra.all_accounts, c.id, c.name, c.slug, c.logo,
                    (SELECT count(*) FROM connector_accounts a WHERE a.connector_id = c.id AND a.status = 'connected') AS accounts
                FROM connector_router_apps ra
                JOIN connectors c ON c.id = ra.connector_id
                WHERE ra.router_id IN (${placeholders})
                ORDER BY c.name COLLATE NOCASE ASC`,
            values: ids,
        }),
        BunSQLite.sql<{ router_id: number; workspace_id: number }>({
            sql: `SELECT router_id, workspace_id FROM workspace_connector_routers WHERE router_id IN (${placeholders})`,
            values: ids,
        }),
        user_id
            ? BunSQLite.sql<{ router_id: number; bot_id: number }>({
                  sql: `SELECT router_id, bot_id FROM bot_connector_routers WHERE router_id IN (${placeholders}) AND user_id = ?`,
                  values: [...ids, Number(user_id)],
              })
            : Promise.resolve({ payload: [] as { router_id: number; bot_id: number }[] }),
        grabRouterAccounts({
            where: `, ra.router_id FROM connector_router_accounts ra
                JOIN connector_accounts a ON a.id = ra.account_id
                LEFT JOIN users u ON u.id = a.user_id
                WHERE ra.router_id IN (${placeholders})`,
            values: ids,
        }),
    ]);

    return rows.map((row) => {
        const id = Number(row.id);

        return parseConnectorRouterRow({
            row,
            apps: (apps.payload || [])
                .filter((app) => Number(app.router_id) == id)
                .map((app) => {
                    const all_accounts = Number(app.all_accounts) != 0;

                    return {
                        id: Number(app.id),
                        name: app.name || "",
                        slug: app.slug || "",
                        logo: app.logo || "",
                        accounts: Number(app.accounts) || 0,
                        all_accounts,
                        account_list: all_accounts
                            ? []
                            : picked.filter(
                                  (account) => account.router_id == id && account.connector_id == Number(app.id),
                              ),
                    };
                }),
            workspace_ids: (workspaces.payload || [])
                .filter((entry) => Number(entry.router_id) == id)
                .map((entry) => Number(entry.workspace_id)),
            bot_ids: (bots.payload || [])
                .filter((entry) => Number(entry.router_id) == id)
                .map((entry) => Number(entry.bot_id)),
        });
    });
}
