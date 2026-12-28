import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import { BotProcessData } from "@/src/data/bot-process-data";
import readBotProcess from "@/src/functions/backend/db/bot-processes/read-bot-process";
import settleBotProcess from "@/src/functions/backend/db/bot-processes/settle-bot-process";

/**
 * How stale `checked_at` may get before it is written again.
 */
const TouchMs = 10 * 60 * 1000;

/**
 * Looks at one running background process and records how it ended once it
 * has. A computer that can't be reached says nothing about it: it is asked
 * again, and only after `BotProcessData.UnreachableMs` taken for gone.
 */
export default async function checkBotProcess({ process }: { process: BUN_SQLITE_COBBLE_BOT_PROCESSES }) {
    const check = await readBotProcess({ process }).catch(() => null);
    const seen_at = Number(process.checked_at) || Number(process.started_at);

    if (!check) {
        if (Date.now() - seen_at < BotProcessData.UnreachableMs) return;

        await settleBotProcess({ process_id: Number(process.id), check: { state: "gone", exit_code: null, output: "" } });

        return;
    }

    if (check.state != "running") {
        await settleBotProcess({ process_id: Number(process.id), check });

        return;
    }

    if (Date.now() - seen_at > TouchMs) {
        await BunSQLite.sql({
            sql: `UPDATE bot_processes SET checked_at = ? WHERE id = ? AND status = 'running'`,
            values: [Date.now(), Number(process.id)],
        });
    }
}
