import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS } from "@/db/types/db";

type Params = {
    /**
     * The super admin's session with the coordinator.
     */
    session_id: number | string;
};

/**
 * The approved requests the coordinator still owes an answer in this
 * session: its runs there answer them (`answer_coordinator_request`).
 */
export default async function grabOpenCoordinatorRequests({ session_id }: Params) {
    const res = await BunSQLite.sql<BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS>({
        sql: `SELECT * FROM coordinator_requests WHERE coordinator_session_id = ? AND status = 'approved' ORDER BY id ASC`,
        values: [Number(session_id)],
    });

    return res.payload || [];
}
