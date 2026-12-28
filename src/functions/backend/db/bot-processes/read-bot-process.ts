import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import { BotProcessData } from "@/src/data/bot-process-data";
import runComputerCommand from "@/src/functions/backend/computers/run-computer-command";
import checkProcessShell from "@/src/utils/bot-process/check-process-shell";
import parseProcessCheck, { type ProcessCheck } from "@/src/utils/bot-process/parse-process-check";
import grabProcessTarget from "./grab-process-target";
import redactProcessOutput from "./redact-process-output";

type Params = {
    process: BUN_SQLITE_COBBLE_BOT_PROCESSES;
    /**
     * How much of the end of its output to read.
     */
    chars?: number;
    signal?: AbortSignal;
};

/**
 * How a background process is doing on its computer right now, with the end
 * of its output (secrets hidden). Null when the computer can't say yet.
 * Throws when it can't be reached.
 */
export default async function readBotProcess({ process, chars = BotProcessData.OutputChars, signal }: Params): Promise<ProcessCheck | null> {
    const target = await grabProcessTarget({ process, signal });

    if (target.state == "gone") return { state: "gone", exit_code: null, output: "" };
    if (target.state == "waiting") return null;

    const result = await runComputerCommand({
        computer: target.computer,
        command: checkProcessShell({
            dir: target.dir,
            run_key: process.run_key || "",
            /**
             * More than is kept: a progress bar's line shrinks to its last
             * state.
             */
            tail_bytes: Math.min(chars * 4, 60_000),
            log_max_bytes: BotProcessData.LogMaxBytes,
        }),
        timeout_ms: BotProcessData.CheckTimeoutMs,
        run_as: target.run_as,
        signal,
    });
    const check = parseProcessCheck({ text: result.output });

    if (!check) return null;

    return { ...check, output: (await redactProcessOutput({ process, text: check.output })).slice(-chars) };
}
