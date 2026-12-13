import { SshBrowserStates, type SshBrowserState } from "@/src/dict/computer-dict";

export type SshBrowserReport = {
    state: SshBrowserState;
    message: string;
    /**
     * The command a root user runs on the server, when `state` is `needs_root`.
     */
    root_command: string | null;
};

type Params = {
    /**
     * What `sshBrowserScript` printed: its own progress, then the
     * `COBBLE_BROWSER_*` lines it ends with.
     */
    output: string;
};

/**
 * The outcome `sshBrowserScript` reports on its last lines, or null when it
 * never got that far (the connection dropped, the shell isn't bash). The
 * last report wins, so a progress line can never pass for one.
 */
export default function parseSshBrowserReport({ output }: Params): SshBrowserReport | null {
    const values: Record<string, string> = {};
    const lines = output.split("\n");
    const start = lines.findLastIndex((line) => line.startsWith("COBBLE_BROWSER_STATE="));

    if (start < 0) return null;

    for (const line of lines.slice(start)) {
        const match = line.match(/^COBBLE_BROWSER_([A-Z]+)=(.*)$/);
        if (match) values[match[1]!] = match[2]!.trim();
    }

    const state = SshBrowserStates.find((item) => item.value == values.STATE)?.value;

    if (!state) return null;

    return {
        state,
        message: values.MESSAGE || "",
        root_command: state == "needs_root" ? values.ROOT || null : null,
    };
}
