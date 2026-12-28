import path from "node:path";
import { AppData } from "@/src/data/app-data";
import type { ComputerRunAs } from "@/src/utils/computer-work-dirs";
import computerWorkerAccount from "@/src/utils/computer-worker-account";

type Params = {
    run_key: string;
    run_as: ComputerRunAs | null;
    /**
     * The home of an SSH server's user; without it the computer is a
     * container.
     */
    ssh_home?: string | null;
};

/**
 * A background process's folder on its computer: private to the account it
 * runs as, in that account's own home beside its env files, never in the
 * run's folder (a log must not eat the workspace's quota).
 */
export default function processDir({ run_key, run_as, ssh_home }: Params) {
    const home = ssh_home || (run_as ? computerWorkerAccount({ bot_id: run_as.bot_id }).home : AppData.ComputerHomeDir);

    return path.posix.join(home, ".cobble", "processes", run_key);
}
