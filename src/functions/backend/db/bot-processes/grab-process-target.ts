import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import type { ComputerApi } from "@/src/functions/backend/computers/computer-fetch";
import ensureSshHome from "@/src/functions/backend/computers/ssh/ensure-ssh-home";
import processDir from "@/src/utils/bot-process/process-dir";
import isComputerDown from "@/src/utils/computer-down";
import type { ComputerRunAs } from "@/src/utils/computer-work-dirs";
import grabComputerTarget from "../computers/grab-computer-target";
import isCoordinatorBot from "./is-coordinator-bot";

export type ProcessTarget =
    | { state: "ready"; computer: ComputerApi; run_as: ComputerRunAs | null; dir: string }
    /**
     * The computer was deleted, or its container isn't running: nothing on
     * it is.
     */
    | { state: "gone" }
    /**
     * Setting up or restarting: worth asking again.
     */
    | { state: "waiting" };

/**
 * Where a background process runs and as whom: a worker's own account, the
 * computer's user for the coordinator, the configured user on an SSH server.
 * Throws when an SSH server can't be reached.
 */
export default async function grabProcessTarget({
    process,
    signal,
}: {
    process: BUN_SQLITE_COBBLE_BOT_PROCESSES;
    signal?: AbortSignal;
}): Promise<ProcessTarget> {
    const computer = await grabComputerTarget({ computer_id: Number(process.computer_id) });

    if (!computer) return { state: "gone" };
    if (!computer.ready) return { state: isComputerDown({ status: computer.status }) ? "gone" : "waiting" };

    const run_key = process.run_key || "";

    if (computer.connection == "ssh") {
        const ssh_home = await ensureSshHome({
            computer: { ssh: computer.ssh, computer_id: Number(process.computer_id) },
            signal,
        });

        return { state: "ready", computer, run_as: null, dir: processDir({ run_key, run_as: null, ssh_home }) };
    }

    const run_as = (await isCoordinatorBot({ bot_id: Number(process.bot_id) }))
        ? null
        : { bot_id: Number(process.bot_id), workspace_id: Number(process.workspace_id) || null };

    return { state: "ready", computer, run_as, dir: processDir({ run_key, run_as }) };
}
