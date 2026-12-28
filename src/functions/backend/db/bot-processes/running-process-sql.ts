import { BotProcessData } from "@/src/data/bot-process-data";
import type { SqlCondition } from "@/src/utils/crew-access/types";

type Params = {
    bot_id: number | string;
    session_id: number | string;
    now?: number;
};

/**
 * The SQL for a background process of the bot's from this session whose
 * report is still to come: running, or ended and about to be reported (one
 * whose report couldn't be delivered in time no longer counts). Selects `id`.
 */
export default function runningProcessSql({ bot_id, session_id, now = Date.now() }: Params): SqlCondition {
    return {
        sql: `SELECT id FROM bot_processes WHERE bot_id = ? AND session_id = ?
            AND (status = 'running' OR (reported_at IS NULL AND finished_at > ?)) LIMIT 1`,
        values: [Number(bot_id), Number(session_id), now - BotProcessData.ReportRetryMs],
    };
}
