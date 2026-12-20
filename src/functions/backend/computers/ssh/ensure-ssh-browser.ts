import type { SshTarget } from "@/src/functions/backend/db/computers/grab-computer-target";
import saveSshBrowserState from "@/src/functions/backend/db/computers/save-ssh-browser-state";
import globalCache from "@/src/utils/global-cache";
import AppError from "@/src/utils/app-error";
import runSshBrowserScript from "./run-ssh-browser-script";
import sshBrowserLock from "./ssh-browser-lock";

type Params = {
    computer: {
        ssh: SshTarget;
        computer_id: number;
    };
    signal?: AbortSignal;
};

/**
 * Makes sure an SSH computer's browser is up: its virtual screen, the
 * server's browser on it and Playwright MCP attached to it, starting
 * whichever isn't (`sshBrowserScript`'s `start`). There is no keeper: the
 * first run or view that needs it starts it, and it then keeps running.
 * Throws with the reason when it won't start; a server whose browser
 * folder is gone (or was set up by an older version) is marked not set up,
 * so runs stop trying.
 */
const slot = globalCache<Map<number, Promise<void>>>({
    name: "cobble.sshBrowserStarts",
});
const starting = slot.get() ?? new Map<number, Promise<void>>();
slot.set(starting);

export default async function ensureSshBrowser(params: Params) {
    const id = params.computer.computer_id;
    params.signal?.throwIfAborted();
    let pending = starting.get(id);
    if (!pending) {
        const started = Date.now();
        pending = start({ computer: params.computer }).finally(() => {
            starting.delete(id);
            // console.info("SSH browser startup", { computer_id: id, duration_ms: Date.now() - started });
        });
        starting.set(id, pending);
    }
    const { signal } = params;
    if (!signal) return pending;
    await new Promise<void>((resolve, reject) => {
        const abort = () => reject(signal.reason);
        signal.addEventListener("abort", abort, { once: true });
        pending
            .then(resolve, reject)
            .finally(() => signal.removeEventListener("abort", abort));
    });
}

async function start({ computer, signal }: Params) {
    await sshBrowserLock.run({
        key: computer.computer_id,
        task: async () => {
            const { report, output } = await runSshBrowserScript({
                computer,
                mode: "start",
                signal,
            });

            if (report?.state == "ready") return;

            if (report?.state == "none") {
                await saveSshBrowserState({
                    computer_id: computer.computer_id,
                    state: "none",
                }).catch(() => {});
            }

            // The server's own report, safe to show whoever opened the view.
            throw new AppError(
                report?.message ||
                    `The browser on this server didn't start.\n${output.slice(-1000)}`,
            );
        },
    });
}
