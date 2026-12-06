import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS, BunSQLiteTables } from "@/db/types/db";
import type { SaveConnectorRouterRequest } from "@/src/schemas/connector-schema";
import AppError from "@/src/utils/app-error";
import connectorSlug from "@/src/utils/connector-slug";
import assertSuperAdmin from "../access/assert-super-admin";
import grabConnector from "../connectors/grab-connector";
import grabConnectorConnection from "../connectors/grab-connector-connection";
import syncConnector from "../connectors/sync-connector";
import grabConnectorRouter from "./grab-connector-router";

type Params = {
    user_id: number | string;
    data: SaveConnectorRouterRequest;
};

/**
 * Makes a router on a connection, or changes one: its name, what it is for,
 * whether it is on, which of the connection's apps it reaches and, per app,
 * either every account a run reaches or only the accounts picked (which then
 * reach every run the router reaches). Super admins only, who may give out
 * any account anyway. An app it newly reaches whose tools were never read is read
 * now, so the router's search has something to find on its first run.
 */
export default async function saveConnectorRouter({ user_id, data }: Params) {
    await assertSuperAdmin({ user_id });

    const connection = await grabConnectorConnection({ connection_id: data.connection_id });
    const existing = data.router_id ? await grabConnectorRouter({ router_id: data.router_id }) : null;

    if (existing && existing.connection_id != connection.id) {
        throw new AppError(`That router belongs to another connection.`);
    }

    /**
     * One entry per app: an app picked twice merges its accounts, and an
     * app picked with no accounts anywhere uses all of them.
     */
    const picks = new Map<number, Set<number> | null>();

    for (const app of data.apps) {
        const id = Number(app.connector_id);
        const known = picks.get(id);

        if (known === null) continue;

        if (!app.account_ids.length) {
            picks.set(id, null);
            continue;
        }

        picks.set(id, new Set([...(known || []), ...app.account_ids.map(Number)]));
    }

    const connector_ids = [...picks.keys()];
    const owned =
        (
            await BunSQLite.sql<{ id: number }>({
                sql: `SELECT id FROM connectors WHERE connection_id = ? AND id IN (${connector_ids.map(() => "?").join(", ")})`,
                values: [connection.id, ...connector_ids],
            })
        ).payload || [];

    if (owned.length != connector_ids.length) {
        throw new AppError(`A router only picks apps of its own connection (${connection.name}).`);
    }

    const account_ids = [...picks.values()].flatMap((set) => [...(set || [])]);
    const accounts = account_ids.length
        ? (
              await BunSQLite.sql<{ id: number; connector_id: number }>({
                  sql: `SELECT id, connector_id FROM connector_accounts WHERE id IN (${account_ids.map(() => "?").join(", ")})`,
                  values: account_ids,
              })
          ).payload || []
        : [];

    for (const [connector_id, set] of picks) {
        for (const account_id of set || []) {
            if (!accounts.some((row) => Number(row.id) == account_id && Number(row.connector_id) == connector_id)) {
                throw new AppError(`An account picked for an app isn't one of that app's accounts.`);
            }
        }
    }

    const now = Date.now();
    let router_id = existing?.id || 0;

    if (existing) {
        await BunSQLite.sql({
            sql: `UPDATE connector_routers SET name = ?, description = ?, enabled = ?, updated_at = ? WHERE id = ?`,
            values: [data.name, data.description, data.enabled ? 1 : 0, now, existing.id],
        });
    } else {
        const taken = new Set(
            ((await BunSQLite.sql<{ slug: string }>({ sql: `SELECT slug FROM connector_routers` })).payload || []).map(
                (row) => row.slug,
            ),
        );
        const base = connectorSlug({ name: data.name, max: 24, fallback: "router" });
        let slug = base;

        for (let suffix = 2; taken.has(slug); suffix++) slug = `${base.slice(0, 20)}-${suffix}`;

        const created = await BunSQLite.insert<BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS, (typeof BunSQLiteTables)[number]>({
            table: "connector_routers",
            data: [
                {
                    connection_id: connection.id,
                    name: data.name,
                    slug,
                    description: data.description,
                    all_bots: 0,
                    enabled: data.enabled ? 1 : 0,
                    user_id: Number(user_id),
                },
            ],
        });

        router_id = Number(created.singleRes?.id || created.postInsertReturn?.insertId);

        if (!created.success || !router_id) throw new AppError(`Couldn't make the router: ${created.msg}`);
    }

    const before = new Set(existing?.apps.map((app) => app.id) || []);

    await BunSQLite.sql({ sql: `DELETE FROM connector_router_accounts WHERE router_id = ?`, values: [router_id] });
    await BunSQLite.sql({ sql: `DELETE FROM connector_router_apps WHERE router_id = ?`, values: [router_id] });

    for (const [connector_id, set] of picks) {
        await BunSQLite.sql({
            sql: `INSERT OR IGNORE INTO connector_router_apps (created_at, updated_at, router_id, connector_id, all_accounts) VALUES (?, ?, ?, ?, ?)`,
            values: [now, now, router_id, connector_id, set ? 0 : 1],
        });

        for (const account_id of set || []) {
            await BunSQLite.sql({
                sql: `INSERT OR IGNORE INTO connector_router_accounts (created_at, updated_at, router_id, account_id) VALUES (?, ?, ?, ?)`,
                values: [now, now, router_id, account_id],
            });
        }
    }

    for (const connector_id of connector_ids.filter((id) => !before.has(id))) {
        const connector = await grabConnector({ connector_id });

        if (!connector.tools.length) await syncConnector({ connector_id });
    }

    return grabConnectorRouter({ router_id, user_id });
}
