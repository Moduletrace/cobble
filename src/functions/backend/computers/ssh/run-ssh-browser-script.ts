import { AppData } from "@/src/data/app-data";
import sshBrowserScript, { type SshBrowserScriptMode } from "@/src/data/ssh-browser-script";
import type { SshTarget } from "@/src/functions/backend/db/computers/grab-computer-target";
import parseSshBrowserReport, { type SshBrowserReport } from "@/src/utils/parse-ssh-browser-report";
import shellQuote from "@/src/utils/shell-quote";
import runSshCommand from "./run-ssh-command";

type Params = {
    computer: {
        ssh: SshTarget;
        computer_id?: number;
    };
    mode: SshBrowserScriptMode;
    /**
     * For `install`: the server's browser to run.
     */
    binary?: string;
    signal?: AbortSignal;
};

export type SshBrowserRun = {
    /**
     * Null when the script never reported (the connection dropped, no bash).
     */
    report: SshBrowserReport | null;
    /**
     * The end of what it printed, report included.
     */
    output: string;
};

/**
 * Runs one mode of the SSH browser's script (`sshBrowserScript`) on the
 * server, under bash whatever the user's login shell is. What it prints
 * goes to a temporary file and only its end comes back: an install's npm
 * and download output would otherwise fill `runSshCommand`'s cap, which
 * keeps the start and would drop the report at the end.
 */
export default async function runSshBrowserScript({ computer, mode, binary, signal }: Params): Promise<SshBrowserRun> {
    const script = shellQuote({ text: sshBrowserScript({ mode, binary }) });
    const command = [
        'log=$(mktemp 2>/dev/null || echo "/tmp/cobble-browser-$$.log")',
        `bash -c ${script} >"$log" 2>&1 </dev/null`,
        `tail -c ${AppData.SshBrowserLogChars} "$log"`,
        'rm -f "$log"',
    ].join("; ");

    const result = await runSshCommand({
        computer,
        command,
        timeout_ms:
            mode == "install"
                ? AppData.SshBrowserInstallTimeoutMs
                : mode == "start" || mode == "check"
                  ? AppData.SshBrowserStartTimeoutMs * 3 + 15_000
                  : 120_000,
        signal,
    });

    return { report: parseSshBrowserReport({ output: result.output }), output: result.output };
}
