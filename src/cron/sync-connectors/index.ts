import BunSQLite from "@moduletrace/bun-sqlite";
import syncConnector from "@/src/functions/backend/db/connectors/sync-connector";
import syncConnectorAccounts from "@/src/functions/backend/db/connectors/sync-connector-accounts";
import syncConnectorConnection from "@/src/functions/backend/db/connectors/sync-connector-connection";
import { logError } from "@/src/functions/backend/logger";

/**
 * Keeps every connection's app list current, reads the tools of the apps
 * someone actually gave to a bot or workspace, directly, through a router
 * given out, or through an account given out (never all of them: a provider lists hundreds), and
 * keeps accounts in line with the provider:
 * the ones a sign-in left waiting, and connected ones an hour later, so an
 * account deleted at the provider shows as revoked (and offers Reconnect)
 * without waiting for a run to fail.
 * Each connection is synced with its own key, so a refused one only affects
 * the apps it read.
 */
export default async function syncConnectors() {
    const connections =
        (
            await BunSQLite.sql<{ id: number }>({
                sql: `SELECT id FROM connector_connections`,
            })
        ).payload || [];

    for (const connection of connections) {
        await syncConnectorConnection({ connection_id: connection.id });
    }

    const assigned =
        (
            await BunSQLite.sql<{ id: number }>({
                sql: `SELECT c.id FROM connectors c
                    WHERE c.enabled = 1
                        AND (c.all_bots = 1
                            OR c.id IN (SELECT connector_id FROM bot_connectors)
                            OR c.id IN (SELECT connector_id FROM workspace_connectors)
                            OR c.id IN (
                                SELECT ra.connector_id FROM connector_router_apps ra
                                JOIN connector_routers r ON r.id = ra.router_id AND r.enabled = 1
                                WHERE r.all_bots = 1
                                    OR r.id IN (SELECT router_id FROM bot_connector_routers)
                                    OR r.id IN (SELECT router_id FROM workspace_connector_routers)
                            )
                            OR c.id IN (
                                SELECT a.connector_id FROM connector_accounts a
                                WHERE a.status = 'connected' AND (
                                    a.all_bots = 1
                                    OR EXISTS (SELECT 1 FROM connector_account_bots ab WHERE ab.account_id = a.id)
                                    OR EXISTS (SELECT 1 FROM connector_account_workspaces aw WHERE aw.account_id = a.id)
                                )
                            ))`,
            })
        ).payload || [];

    for (const connector of assigned) {
        await syncConnector({ connector_id: connector.id });
    }

    const now = Date.now();
    const stale_after = now - 60 * 60 * 1000;
    const waiting =
        (
            await BunSQLite.sql<{ connector_id: number; user_id: number }>({
                sql: `SELECT connector_id, user_id FROM connector_requests WHERE status = 'pending' AND expires_at > ?
                    UNION
                    SELECT connector_id, user_id FROM connector_accounts WHERE status != 'connected'
                    UNION
                    SELECT connector_id, user_id FROM connector_accounts
                        WHERE status = 'connected' AND (last_checked_at IS NULL OR last_checked_at < ?)`,
                values: [now, stale_after],
            })
        ).payload || [];

    for (const request of waiting) {
        // One user's refused listing mustn't stop the others, but it is
        // logged: a sync that fails quietly every 15 minutes is how an
        // expired account stays "connected" for weeks.
        await syncConnectorAccounts({
            user_id: request.user_id,
            connector_id: request.connector_id,
        }).catch((error: unknown) =>
            logError({
                title: "Connector account sync failed",
                category: "system",
                error,
                user_id: Number(request.user_id),
                metadata: { connector_id: request.connector_id },
            }).catch(() => {}),
        );
    }
}