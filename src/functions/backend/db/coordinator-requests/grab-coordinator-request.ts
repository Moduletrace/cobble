import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS } from "@/db/types/db";
import AppError from "@/src/utils/app-error";
import grabCrewRole from "../access/grab-crew-role";

type Params = {
    request_id: number | string;
    user_id: number | string;
};

/**
 * One worker's request to the coordinator, for the user it was made for or
 * the super admin (who decides it, wherever they read it), or an
 * `AppError`.
 */
export default async function grabCoordinatorRequest({ request_id, user_id }: Params) {
    const row = (
        await BunSQLite.sql<BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS>({
            sql: `SELECT * FROM coordinator_requests WHERE id = ? LIMIT 1`,
            values: [Number(request_id)],
        })
    ).payload?.[0];

    if (!row?.id) throw new AppError(`That request doesn't exist.`);

    if (Number(row.user_id) != Number(user_id) && (await grabCrewRole({ user_id })) != "super_admin") {
        throw new AppError(`That request doesn't exist.`);
    }

    return row;
}
