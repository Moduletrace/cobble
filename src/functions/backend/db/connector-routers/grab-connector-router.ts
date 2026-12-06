import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS } from "@/db/types/db";
import AppError from "@/src/utils/app-error";
import attachConnectorRouterDetails from "./attach-connector-router-details";

type Params = {
    router_id: number | string;
    /**
     * Whose own bot attachments to read with it.
     */
    user_id?: number | string;
};

/**
 * One router with its apps and grants, or an error that it's gone.
 */
export default async function grabConnectorRouter({ router_id, user_id }: Params) {
    const row = (
        await BunSQLite.sql<BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS>({
            sql: `SELECT * FROM connector_routers WHERE id = ?`,
            values: [Number(router_id)],
        })
    ).payload?.[0];

    if (!row) throw new AppError(`That router doesn't exist.`);

    const [router] = await attachConnectorRouterDetails({ rows: [row], user_id });

    return router!;
}
