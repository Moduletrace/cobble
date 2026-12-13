import { AppData } from "@/src/data/app-data";

type Params = {
    state?: string | null;
    /**
     * When the install started (`computers.ssh_browser_checked_at`).
     */
    checked_at?: number | string | null;
    now?: number;
};

/**
 * Whether an SSH computer's browser install was left `installing` by a
 * process that's gone (the app restarted mid-install): past the longest an
 * install may take, nothing will ever finish it, so it reads as failed and
 * can be set up again.
 */
export default function sshBrowserInterrupted({ state, checked_at, now = Date.now() }: Params) {
    if (state != "installing") return false;

    const started = Number(checked_at) || 0;

    return now - started > AppData.SshBrowserInstallTimeoutMs + 60_000;
}
