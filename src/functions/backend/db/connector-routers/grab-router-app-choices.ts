import BunSQLite from "@moduletrace/bun-sqlite";
import type { ConnectorRouterApp } from "@/src/types";
import grabRouterAccounts from "./grab-router-accounts";

type Params = {
    connection_id: number | string;
};

/**
 * The apps a router on this connection may pick: the enabled ones somebody
 * has a connected account for, each with those accounts, so a router can
 * take one account of an app rather than all of them. An app nobody signed in to would give a
 * router's runs nothing to call. Read whole: a connection holds thousands of
 * apps, but only the handful people connected.
 */
export default async function grabRouterAppChoices({ connection_id }: Params): Promise<ConnectorRouterApp[]> {
    const rows =
        (
            await BunSQLite.sql<Pick<ConnectorRouterApp, "id" | "name" | "slug" | "logo" | "accounts">>({
                sql: `SELECT c.id, c.name, c.slug, c.logo, count(a.id) AS accounts
                    FROM connectors c
                    JOIN connector_accounts a ON a.connector_id = c.id AND a.status = 'connected'
                    WHERE c.connection_id = ? AND c.enabled = 1
                    GROUP BY c.id
                    ORDER BY c.name COLLATE NOCASE ASC`,
                values: [Number(connection_id)],
            })
        ).payload || [];

    const accounts = await grabRouterAccounts({
        where: `FROM connector_accounts a
            JOIN connectors c ON c.id = a.connector_id
            LEFT JOIN users u ON u.id = a.user_id
            WHERE c.connection_id = ? AND a.status = 'connected'`,
        values: [Number(connection_id)],
    });

    return rows.map((row) => ({
        id: Number(row.id),
        name: row.name || "",
        slug: row.slug || "",
        logo: row.logo || "",
        accounts: Number(row.accounts) || 0,
        all_accounts: true,
        account_list: accounts.filter((account) => account.connector_id == Number(row.id)),
    }));
}
