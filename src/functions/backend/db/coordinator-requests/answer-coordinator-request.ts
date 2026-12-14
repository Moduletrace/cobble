import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import deliverCoordinatorRequestOutcome from "./deliver-coordinator-request-outcome";

type Params = {
    request_id: number | string;
    /**
     * The session the coordinator's run answers from: only the session the
     * request was approved into may answer it.
     */
    coordinator_session_id: number | string;
    outcome: "done" | "refused";
    note: string;
};

/**
 * The coordinator's answer to an approved request, once, from the
 * conversation it was handed to it in. The worker hears it at once (it
 * answers in a reply of its own, so nothing waits on this run). Returns
 * the request, or null when it was already answered or isn't this
 * session's.
 */
export default async function answerCoordinatorRequest({ request_id, coordinator_session_id, outcome, note }: Params) {
    const now = Date.now();
    const res = await BunSQLite.sql<BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS>({
        sql: `UPDATE coordinator_requests SET status = ?, answer = ?, answered_at = ?, updated_at = ?
            WHERE id = ? AND coordinator_session_id = ? AND status = 'approved'
            RETURNING *`,
        values: [outcome, note.trim().slice(0, AppData.CoordinatorRequestAnswerMaxChars), now, now, Number(request_id), Number(coordinator_session_id)],
    });
    const answered = res.payload?.[0] || null;

    if (answered?.id) await deliverCoordinatorRequestOutcome({ request_id: answered.id });

    return answered;
}
