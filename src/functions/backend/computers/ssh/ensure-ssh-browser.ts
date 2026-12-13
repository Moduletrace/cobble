import type { SshTarget } from "@/src/functions/backend/db/computers/grab-computer-target";
import saveSshBrowserState from "@/src/functions/backend/db/computers/save-ssh-browser-state";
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
 * Makes sure an SSH computer's browser (Playwright MCP) is answering on
 * the server's loopback, starting it when it isn't (`sshBrowserScript`'s
 * `start`). There is no keeper: the first run that needs it starts it, and
 * Playwright MCP closes Chromium itself after an idle hour, relaunching it
 * on the next call. Throws with the reason when it won't start; a server
 * whose browser folder is gone is marked not set up, so runs stop trying.
 */
export default async function ensureSshBrowser({ computer, signal }: Params) {
    await sshBrowserLock.run({
        key: computer.computer_id,
        task: async () => {
            const { report, output } = await runSshBrowserScript({ computer, mode: "start", signal });

            if (report?.state == "ready") return;

            if (report?.state == "none") {
                await saveSshBrowserState({ computer_id: computer.computer_id, state: "none" }).catch(() => {});
            }

            throw new Error(report?.message || `The browser on this server didn't start.\n${output.slice(-1000)}`);
        },
    });
}
