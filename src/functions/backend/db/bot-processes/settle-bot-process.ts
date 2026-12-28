import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import type { ProcessCheck } from "@/src/utils/bot-process/parse-process-check";
import processEndStatus from "@/src/utils/bot-process/process-end-status";
import pushBotProcess from "./push-bot-process";

type Params = {
    process_id: number;
    check: ProcessCheck;
    /**
     * The bot heard how it ended from the call it made, so nothing is
     * reported.
     */
    reported?: boolean;
};

/**
 * Records how a background process ended, once: whoever sees it first (the
 * watcher, a stop, the start itself) writes it, and null comes back to the
 * others. The watcher then reports it to the bot. One the bot stopped itself
 * needs no report.
 */
export default async function settleBotProcess({ process_id, check, reported }: Params) {
    const now = Date.now();
    const process = (
        await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_PROCESSES>({
            sql: `SELECT * FROM bot_processes WHERE id = ? LIMIT 1`,
            values: [process_id],
        })
    ).payload?.[0];

    if (process?.status != "running") return null;

    const settled = (
        await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_PROCESSES>({
            sql: `UPDATE bot_processes SET status = ?, exit_code = ?, output = ?, finished_at = ?, updated_at = ?,
                    reported_at = CASE WHEN ? = 1 OR stopped_by = 'bot' THEN ? ELSE NULL END
                WHERE id = ? AND status = 'running' RETURNING *`,
            values: [
                processEndStatus({ check, stopped: Boolean(process.stopped_by) }),
                check.exit_code,
                check.output || null,
                now,
                now,
                reported ? 1 : 0,
                now,
                process_id,
            ],
        })
    ).payload?.[0];

    if (!settled?.id) return null;

    pushBotProcess({ process: settled });

    return settled;
}
