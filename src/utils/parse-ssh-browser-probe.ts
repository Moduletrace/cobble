import parseSshBrowserReport, { type SshBrowserReport } from "./parse-ssh-browser-report";

export type SshBrowserFound = {
    /**
     * The browser's command, as the server's `PATH` finds it.
     */
    path: string;
    /**
     * What `--version` printed, empty when it printed nothing.
     */
    version: string;
};

export type SshBrowserProbe = {
    browsers: SshBrowserFound[];
    /**
     * TigerVNC's Xvnc, when the server has one that listens on a Unix socket.
     */
    xvnc: string | null;
    xauth: string | null;
    /**
     * `needs_root` with the command when something is missing, else `none`.
     */
    report: SshBrowserReport | null;
};

type Params = {
    /**
     * What `sshBrowserScript`'s `probe` printed.
     */
    output: string;
};

/**
 * What `sshBrowserScript`'s `probe` found on an SSH server: its browsers
 * (one `COBBLE_BROWSER_FOUND` line each, path and version split by a tab),
 * its virtual screen and xauth, and the report that ends it.
 */
export default function parseSshBrowserProbe({ output }: Params): SshBrowserProbe {
    const browsers: SshBrowserFound[] = [];
    let xvnc: string | null = null;
    let xauth: string | null = null;

    for (const line of output.split("\n")) {
        const found = line.match(/^COBBLE_BROWSER_FOUND=([^\t]+)\t?(.*)$/);

        if (found) {
            const path = found[1]!.trim();

            if (path.startsWith("/") && !browsers.some((browser) => browser.path == path)) {
                browsers.push({ path, version: found[2]!.trim() });
            }

            continue;
        }

        const tool = line.match(/^COBBLE_BROWSER_(XVNC|XAUTH)=(.*)$/);

        if (tool) {
            const value = tool[2]!.trim() || null;

            if (tool[1] == "XVNC") xvnc = value;
            else xauth = value;
        }
    }

    return { browsers, xvnc, xauth, report: parseSshBrowserReport({ output }) };
}
