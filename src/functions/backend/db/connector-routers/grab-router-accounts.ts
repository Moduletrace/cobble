import BunSQLite from "@moduletrace/bun-sqlite";
import type { ConnectorRouterAccount } from "@/src/types";

type Params = {
    /**
     * The SQL that picks the accounts (`a`), with its values.
     */
    where: string;
    values: (number | string)[];
};

type Row = ConnectorRouterAccount & { router_id?: number };

/**
 * Accounts as a router's settings show them: label, owner and status, with
 * the router they were picked for when the query joins one.
 */
export default async function grabRouterAccounts({ where, values }: Params): Promise<Row[]> {
    const rows =
        (
            await BunSQLite.sql<Row>({
                sql: `SELECT a.id, a.connector_id, a.label, a.status,
                        trim(coalesce(u.first_name, '') || ' ' || coalesce(u.last_name, '')) AS owner_name ${where}
                    ORDER BY a.label COLLATE NOCASE ASC, a.id ASC`,
                values,
            })
        ).payload || [];

    return rows.map((row) => ({
        id: Number(row.id),
        connector_id: Number(row.connector_id),
        label: row.label || "",
        owner_name: row.owner_name || "",
        status: row.status || "",
        router_id: row.router_id === undefined ? undefined : Number(row.router_id),
    }));
}
