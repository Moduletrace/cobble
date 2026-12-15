import type { SshBrowserScriptMode } from "@/src/data/ssh-browser-script";
import grabComputerTarget from "@/src/functions/backend/db/computers/grab-computer-target";
import saveSshBrowserState from "@/src/functions/backend/db/computers/save-ssh-browser-state";
import logEvent from "@/src/functions/backend/logger";
import AppError from "@/src/utils/app-error";
import runSshBrowserScript from "./run-ssh-browser-script";
import sshBrowserLock from "./ssh-browser-lock";

type Params = {
    computer_id: number;
    /**
     * `install` sets it up (or finishes setting it up), `check` tests it
     * again (after root ran the command it asked for), `remove` stops it
     * and deletes its folder.
     */
    mode: Extract<SshBrowserScriptMode, "install" | "check" | "remove">;
    /**
     * For `install`: the server's browser to run (a path `probeSshBrowser`
     * found).
     */
    binary?: string;
    user_id: number;
};

/**
 * Runs an SSH computer's browser script and records the outcome on the
 * computer (`saveSshBrowserState`, which pushes it live). An install is
 * recorded `installing` first, so the page shows it while it runs; call it
 * without awaiting for that. Throws only when another job holds the
 * computer's browser (`sshBrowserLock`); any other failure is returned as
 * a `failed` report, and recorded as the state `failed` for an install (a
 * check or a removal that couldn't reach the server leaves the state as it
 * was).
 */
export default async function setupSshBrowser({ computer_id, mode, binary, user_id }: Params) {
    if (sshBrowserLock.busy({ key: computer_id })) {
        throw new AppError("The browser on this server is already being set up or checked. Wait for it to finish.");
    }

    return sshBrowserLock.run({
        key: computer_id,
        task: async () => {
            try {
                const target = await grabComputerTarget({ computer_id });

                if (!target?.ready || target.connection != "ssh") {
                    throw new AppError("This isn't an SSH computer with a host and user.");
                }

                if (mode == "install") {
                    if (!binary) throw new AppError("Pick one of the server's browsers.");

                    await saveSshBrowserState({ computer_id, state: "installing", binary });
                }

                const { report, output } = await runSshBrowserScript({
                    computer: { ssh: target.ssh, computer_id },
                    mode,
                    binary,
                });

                if (!report) {
                    throw new AppError(`The server didn't finish the script (is bash installed?).\n${output.slice(-2000)}`);
                }

                await saveSshBrowserState({
                    computer_id,
                    state: mode == "remove" ? "none" : report.state,
                    log: report.state == "ready" ? null : output,
                    root_command: report.root_command,
                    binary: mode == "remove" ? null : undefined,
                });

                await logEvent({
                    title: `SSH browser ${mode}`,
                    category: "system",
                    user_id,
                    plain_text: `User #${user_id} ran the browser ${mode} on SSH computer #${computer_id}: ${report.state}. ${report.message}`,
                    metadata: { computer_id, mode, state: report.state },
                }).catch(() => {});

                return report;
            } catch (error: any) {
                const message = error?.message || String(error);

                // Only an install was recorded as running: a check or a
                // removal that couldn't reach the server leaves the state
                // as it was, and says why to whoever pressed it.
                if (mode == "install") {
                    await saveSshBrowserState({ computer_id, state: "failed", log: message }).catch(() => {});
                }

                return { state: "failed" as const, message, root_command: null };
            }
        },
    });
}
