import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_CONNECTOR_ACCOUNTS, BUN_SQLITE_COBBLE_CONNECTORS } from "@/db/types/db";
import type { ConnectorAccountRecord, ConnectorRecord } from "@/src/types";
import botConnectorsSql from "@/src/utils/bot-connectors-sql";
import botConnectorRoutersSql from "@/src/utils/bot-connector-routers-sql";
import connectorAccountReachSql from "@/src/utils/connector-account-reach-sql";
import attachConnectorAccountScopes from "./attach-connector-account-scopes";
import parseConnectorAccountRow from "./parse-connector-account-row";
import parseConnectorRow from "./parse-connector-row";

type Params = {
    /**
     * The user the run is for: their own accounts, and the ones given to
     * this place.
     */
    user_id: number | string;
    bot_id: number | string;
    workspace_id?: number | string | null;
};

export type RunConnector = {
    connector: ConnectorRecord;
    /**
     * The accounts the run may use for it: the user's own, every connected
     * account of a connector given to this workspace, and every one given to
     * this bot, this workspace or every bot. Empty means nothing to call
     * with: the card asks them to connect one.
     */
    accounts: ConnectorAccountRecord[];
    /**
     * The user's own sign-in for it that doesn't work right now (expired at
     * the provider, gone from it, or never finished), newest first: what the
     * run says instead of "no account", and the row a connect card
     * reconnects rather than adding a second card beside it.
     */
    lapsed: ConnectorAccountRecord | null;
    /**
     * The routers that bring it to this run, by name. An app any router
     * reaches is run through the router's tools, even when it was also given
     * directly, so its own tools never fill the prompt.
     */
    routers: string[];
    /**
     * True when every router bringing it picked its accounts and it wasn't
     * given directly: `accounts` are only those, and connecting another
     * account wouldn't add one.
     */
    picked: boolean;
};

type AccountRow = BUN_SQLITE_COBBLE_CONNECTOR_ACCOUNTS & { owner_name?: string };

/**
 * The connectors one run reaches (`botConnectorsSql`) with the accounts it
 * may act through: its own user's, never another person's unless that
 * account was given to this bot, this workspace or every bot, or its app was
 * given to this workspace. A connector reaches a run without any account; it
 * only becomes callable once there is one. Apps of the routers the run
 * reaches (`botConnectorRoutersSql`) are read beside the ones given directly.
 */
export default async function grabRunConnectors({ user_id, bot_id, workspace_id }: Params): Promise<RunConnector[]> {
    const direct =
        (
            await BunSQLite.sql<BUN_SQLITE_COBBLE_CONNECTORS>(
                botConnectorsSql({ bot_id, user_id, workspace_id }),
            )
        ).payload || [];
    const reach = botConnectorRoutersSql({ bot_id, user_id, workspace_id });
    const router_apps =
        (
            await BunSQLite.sql<{ connector_id: number; router_name: string; router_id: number; all_accounts: number }>({
                sql: `SELECT ra.connector_id, ra.all_accounts, r.id AS router_id, r.name AS router_name
                    FROM (${reach.sql}) r
                    JOIN connector_router_apps ra ON ra.router_id = r.id
                    ORDER BY r.id ASC, ra.id ASC`,
                values: reach.values,
            })
        ).payload || [];
    const routed_ids = [...new Set(router_apps.map((row) => Number(row.connector_id)))].filter(
        (id) => !direct.some((row) => Number(row.id) == id),
    );
    const routed = routed_ids.length
        ? (
              await BunSQLite.sql<BUN_SQLITE_COBBLE_CONNECTORS>({
                  sql: `SELECT * FROM connectors WHERE enabled = 1 AND id IN (${routed_ids.map(() => "?").join(", ")}) ORDER BY id ASC`,
                  values: routed_ids,
              })
          ).payload || []
        : [];
    const found = [...direct, ...routed];

    if (!found.length) return [];

    /**
     * The accounts routers picked for their apps: each reaches every run the
     * router reaches, whoever owns it, as an account given out does.
     */
    const router_ids = [...new Set(router_apps.map((row) => Number(row.router_id)))];
    const picked_rows = router_ids.length
        ? (
              await BunSQLite.sql<{ router_id: number; account_id: number; connector_id: number }>({
                  sql: `SELECT ra.router_id, ra.account_id, a.connector_id FROM connector_router_accounts ra
                      JOIN connector_accounts a ON a.id = ra.account_id
                      WHERE ra.router_id IN (${router_ids.map(() => "?").join(", ")})`,
                  values: router_ids,
              })
          ).payload || []
        : [];
    const picked_ids = [...new Set(picked_rows.map((row) => Number(row.account_id)))];

    /**
     * Which accounts an app may use in this run: null for every account it
     * reaches (given directly, or a router taking all of them), else only
     * the ones its routers picked.
     */
    const allowedFor = (connector_id: number): Set<number> | null => {
        if (direct.some((row) => Number(row.id) == connector_id)) return null;

        const rows = router_apps.filter((row) => Number(row.connector_id) == connector_id);

        if (rows.some((row) => Number(row.all_accounts) != 0)) return null;

        return new Set(
            picked_rows
                .filter(
                    (row) =>
                        Number(row.connector_id) == connector_id &&
                        rows.some((app) => Number(app.router_id) == Number(row.router_id)),
                )
                .map((row) => Number(row.account_id)),
        );
    };

    const connectors = found.map((row) => parseConnectorRow({ row }));
    const ids = connectors.map((connector) => connector.id);
    const workspace_reach = connectorAccountReachSql({ workspace_id });
    const rows =
        (
            await BunSQLite.sql<AccountRow>({
                sql: `SELECT a.*, trim(coalesce(u.first_name, '') || ' ' || coalesce(u.last_name, '')) AS owner_name
                    FROM connector_accounts a
                    LEFT JOIN users u ON u.id = a.user_id
                    WHERE a.connector_id IN (${ids.map(() => "?").join(", ")})
                    AND a.status = 'connected'
                    AND (
                        a.user_id = ?
                        OR a.all_bots = 1
                        OR EXISTS (SELECT 1 FROM connector_account_bots b WHERE b.account_id = a.id AND b.bot_id = ?)
                        OR EXISTS (SELECT 1 FROM connector_account_workspaces w WHERE w.account_id = a.id AND w.workspace_id = ?)
                        ${workspace_reach.sql}
                        ${picked_ids.length ? `OR a.id IN (${picked_ids.map(() => "?").join(", ")})` : ""}
                    )
                    ORDER BY a.id ASC`,
                values: [...ids, Number(user_id), Number(bot_id), Number(workspace_id || 0), ...workspace_reach.values, ...picked_ids],
            })
        ).payload || [];

    const scopes = await attachConnectorAccountScopes({ account_ids: rows.map((row) => Number(row.id)) });
    const accounts = rows.map((row) =>
        parseConnectorAccountRow({
            row,
            workspace_ids: scopes.get(Number(row.id))?.workspace_ids || [],
            bot_ids: scopes.get(Number(row.id))?.bot_ids || [],
            owner_name: row.owner_name || "",
        }),
    );

    const lapsed_rows =
        (
            await BunSQLite.sql<BUN_SQLITE_COBBLE_CONNECTOR_ACCOUNTS>({
                sql: `SELECT * FROM connector_accounts
                    WHERE connector_id IN (${ids.map(() => "?").join(", ")})
                    AND user_id = ? AND status != 'connected'
                    ORDER BY updated_at DESC, id DESC`,
                values: [...ids, Number(user_id)],
            })
        ).payload || [];

    return connectors.map((connector) => {
        const allowed = allowedFor(connector.id);
        const lapsed = lapsed_rows.find(
            (row) => Number(row.connector_id) == connector.id && (!allowed || allowed.has(Number(row.id))),
        );

        return {
            connector,
            accounts: accounts.filter(
                (account) => account.connector_id == connector.id && (!allowed || allowed.has(account.id)),
            ),
            lapsed: lapsed ? parseConnectorAccountRow({ row: lapsed }) : null,
            picked: Boolean(allowed),
            routers: [
                ...new Set(
                    router_apps
                        .filter((row) => Number(row.connector_id) == connector.id)
                        .map((row) => row.router_name),
                ),
            ],
        };
    });
}