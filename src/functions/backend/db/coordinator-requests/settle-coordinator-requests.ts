import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOTS_QUEUE } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import { logError } from "@/src/functions/backend/logger";
import hasOpenWork from "../bots-queue/has-open-work";
import deliverCoordinatorRequestOutcome from "./deliver-coordinator-request-outcome";
import grabOpenCoordinatorRequests from "./grab-open-coordinator-requests";

type Params = {
    job: Pick<BUN_SQLITE_COBBLE_BOTS_QUEUE, "id" | "bot_id" | "session_id">;
    /**
     * What the job ended with: its report, or why it failed.
     */
    text?: string | null;
    failed?: boolean;
};

/**
 * When a coordinator's run ends (done, failed, lost, stopped, cancelled) in
 * a session holding approved requests it never answered, and nothing else
 * of its is still open there (a task its reply queued answers them in its
 * turn), those requests fail with what the run said, and each worker that
 * asked is told. Never throws.
 */
export default async function settleCoordinatorRequests({ job, text, failed }: Params) {
    try {
        if (!job.id || !job.bot_id || !job.session_id) return;

        const open = await grabOpenCoordinatorRequests({ session_id: job.session_id });

        if (!open.length) return;

        if (await hasOpenWork({ bot_id: job.bot_id, session_id: job.session_id, exclude_job_id: job.id })) return;

        const answer = (
            failed
                ? `The coordinator's run on it failed: ${text?.trim() || "no reason given"}`
                : `The coordinator ended its run without answering it.${text?.trim() ? ` What it said: ${text.trim()}` : ""}`
        ).slice(0, AppData.CoordinatorRequestAnswerMaxChars);

        for (const request of open) {
            const now = Date.now();
            const settled = await BunSQLite.sql<{ id: number }>({
                sql: `UPDATE coordinator_requests SET status = 'failed', answer = ?, answered_at = ?, updated_at = ?
                    WHERE id = ? AND status = 'approved' RETURNING id`,
                values: [answer, now, now, Number(request.id)],
            });

            if (settled.payload?.[0]) await deliverCoordinatorRequestOutcome({ request_id: Number(request.id) });
        }
    } catch (error) {
        await logError({
            title: `A coordinator's run ended and its open requests weren't settled`,
            error,
            metadata: { job_id: job.id },
        }).catch(() => {});
    }
}
