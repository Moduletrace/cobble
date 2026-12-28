import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import { BotProcessData } from "@/src/data/bot-process-data";
import type { ComputerApi } from "@/src/functions/backend/computers/computer-fetch";
import runComputerCommand from "@/src/functions/backend/computers/run-computer-command";
import computerDirsShell from "@/src/harness/tools/computer/computer-dirs-shell";
import startProcessShell from "@/src/utils/bot-process/start-process-shell";
import type { ProcessCheck } from "@/src/utils/bot-process/parse-process-check";
import AppError from "@/src/utils/app-error";
import type { ComputerRunDirs } from "@/src/utils/computer-work-dirs";
import shellQuote from "@/src/utils/shell-quote";
import grabProcessTarget from "./grab-process-target";
import grabRunningBotProcesses from "./grab-running-bot-processes";
import pushBotProcess from "./push-bot-process";
import readBotProcess from "./read-bot-process";
import settleBotProcess from "./settle-bot-process";
import stopBotProcess from "./stop-bot-process";

type Params = {
    title: string;
    command: string;
    /**
     * Where it starts, already checked against the run's folders.
     */
    cwd: string;
    computer: ComputerApi;
    dirs: ComputerRunDirs;
    /**
     * The env file it loads.
     */
    shell_path: string;
    computer_id: number;
    user_id: number;
    bot_id: number;
    session_id: number;
    workspace_id: number | null;
    job_id: number | null;
    plan_id: number | null;
    ask_id: number | null;
};

export type StartedBotProcess = {
    process: BUN_SQLITE_COBBLE_BOT_PROCESSES;
    /**
     * The same command was already running from this conversation, so none
     * was started (a run tried again starts its work again).
     */
    already?: boolean;
    /**
     * It ended within the start's own wait: how.
     */
    ended?: ProcessCheck;
};

/**
 * Starts a command on a computer that goes on past the run, and records it
 * for the watcher. The row is written first, so a process never runs with
 * nothing knowing of it; `checked_at` marks the start as finished, and the
 * watcher leaves the row alone until then.
 */
export default async function startBotProcess({
    title,
    command,
    cwd,
    computer,
    dirs,
    shell_path,
    ...owner
}: Params): Promise<StartedBotProcess> {
    const running = await grabRunningBotProcesses({ bot_id: owner.bot_id, user_id: owner.user_id });
    const same = running.find(
        (row) =>
            row.command == command &&
            row.cwd == cwd &&
            Number(row.computer_id) == owner.computer_id &&
            Number(row.session_id) == owner.session_id,
    );

    if (same) return { process: same, already: true };

    if (running.length >= BotProcessData.MaxRunning) {
        throw new AppError(
            `You already have ${running.length} background processes running for this user (${running.map((row) => `#${row.id} ${row.title}`).join(", ")}), the most allowed. Wait for one to end, or stop one with stop_process.`,
        );
    }

    const now = Date.now();
    const process = (
        await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_PROCESSES>({
            sql: `INSERT INTO bot_processes (created_at, updated_at, title, command, cwd, run_key, status, started_at,
                    user_id, bot_id, session_id, workspace_id, computer_id, job_id, plan_id, ask_id)
                VALUES (?, ?, ?, ?, ?, ?, 'running', ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
            values: [
                now,
                now,
                title,
                command,
                cwd,
                crypto.randomUUID(),
                now,
                owner.user_id,
                owner.bot_id,
                owner.session_id,
                owner.workspace_id,
                owner.computer_id,
                owner.job_id,
                owner.plan_id,
                owner.ask_id,
            ],
        })
    ).payload?.[0];

    if (!process?.id) throw new Error(`The process couldn't be recorded, so it wasn't started.`);

    try {
        const target = await grabProcessTarget({ process });

        if (target.state != "ready") throw new AppError(`The computer isn't ready.`);

        const result = await runComputerCommand({
            computer,
            command: [
                computerDirsShell({ dirs }),
                `[ -f ${shell_path} ] && . ${shell_path}; `,
                `cd ${shellQuote({ text: cwd })} || exit 96; `,
                startProcessShell({
                    command,
                    dir: target.dir,
                    run_key: process.run_key || "",
                    wait_seconds: BotProcessData.StartWaitSeconds,
                    keep_days: BotProcessData.KeepDays,
                }),
            ].join(""),
            timeout_ms: BotProcessData.CheckTimeoutMs,
            run_as: dirs.run_as,
        });

        if (result.exit_code !== 0) {
            throw new AppError(`It didn't start: ${result.output.trim().slice(-500) || `exit code ${result.exit_code ?? "unknown"}`}`);
        }
    } catch (error) {
        await discard({ process });

        throw error;
    }

    const check = await readBotProcess({ process }).catch(() => null);

    if (check?.state == "exited") {
        const settled = await settleBotProcess({ process_id: Number(process.id), check, reported: true });

        return { process: settled || process, ended: check };
    }

    await BunSQLite.sql({ sql: `UPDATE bot_processes SET checked_at = ? WHERE id = ?`, values: [Date.now(), Number(process.id)] });
    pushBotProcess({ process });

    return { process };
}

/**
 * A start that failed, or whose answer never came: whatever did start is
 * ended, and the row goes.
 */
async function discard({ process }: { process: BUN_SQLITE_COBBLE_BOT_PROCESSES }) {
    await stopBotProcess({ process, stopped_by: "bot" }).catch(() => null);
    await BunSQLite.sql({ sql: `DELETE FROM bot_processes WHERE id = ?`, values: [Number(process.id)] });
}
