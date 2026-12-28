import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import { BotProcessData } from "@/src/data/bot-process-data";
import type { BotProcessStopper } from "@/src/dict/bot-process-dict";
import runComputerCommand from "@/src/functions/backend/computers/run-computer-command";
import stopProcessShell from "@/src/utils/bot-process/stop-process-shell";
import AppError from "@/src/utils/app-error";
import grabProcessTarget from "./grab-process-target";
import readBotProcess from "./read-bot-process";
import settleBotProcess from "./settle-bot-process";

type Params = {
    process: BUN_SQLITE_COBBLE_BOT_PROCESSES;
    stopped_by: BotProcessStopper;
};

/**
 * Stops a background process and everything it started, and records what it
 * had printed by then. One the user stops is reported to the bot (by the
 * watcher, like any that ends). Who stopped it is written first, so the
 * watcher seeing it end meanwhile reads the same. Returns it as it ended;
 * throws when its computer can't be reached or it won't end, and it then
 * stays running.
 */
export default async function stopBotProcess({ process, stopped_by }: Params) {
    const id = Number(process.id);

    if (process.status != "running") return process;

    const target = await grabProcessTarget({ process });

    if (target.state == "waiting") {
        throw new AppError(`Its computer is starting up. Try again in a moment.`);
    }

    await BunSQLite.sql({
        sql: `UPDATE bot_processes SET stopped_by = ?, updated_at = ? WHERE id = ? AND status = 'running'`,
        values: [stopped_by, Date.now(), id],
    });

    try {
        if (target.state == "ready") {
            const result = await runComputerCommand({
                computer: target.computer,
                command: stopProcessShell({ dir: target.dir, run_key: process.run_key || "", stop_seconds: BotProcessData.StopSeconds }),
                timeout_ms: (BotProcessData.StopSeconds + 10) * 1000,
                run_as: target.run_as,
            });

            if (result.exit_code !== 0) throw new AppError(`It didn't stop. Try again.`);
        }
    } catch (error) {
        await BunSQLite.sql({
            sql: `UPDATE bot_processes SET stopped_by = NULL, updated_at = ? WHERE id = ? AND status = 'running'`,
            values: [Date.now(), id],
        });

        throw error;
    }

    const check = await readBotProcess({ process }).catch(() => null);

    await settleBotProcess({
        process_id: id,
        check: { state: "exited", exit_code: null, output: check?.output || "" },
    });

    return (
        (
            await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_PROCESSES>({
                sql: `SELECT * FROM bot_processes WHERE id = ? LIMIT 1`,
                values: [id],
            })
        ).payload?.[0] || process
    );
}
