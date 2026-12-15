import { describe, expect, test } from "bun:test";
import parseSshBrowserProbe from "./parse-ssh-browser-probe";

describe("parseSshBrowserProbe", () => {
    test("reads each browser, the screen and the report", () => {
        const output = [
            "COBBLE_BROWSER_FOUND=/usr/bin/google-chrome-stable\tGoogle Chrome 159.0.8154.58 ",
            "COBBLE_BROWSER_FOUND=/usr/bin/chromium\tChromium 156.0.8078.149 built on Debian GNU/Linux 13 (trixie)",
            "COBBLE_BROWSER_XVNC=",
            "COBBLE_BROWSER_XAUTH=/usr/bin/xauth",
            "",
            "COBBLE_BROWSER_STATE=needs_root",
            "COBBLE_BROWSER_MESSAGE=This server is missing: tigervnc-standalone-server.",
            "COBBLE_BROWSER_ROOT=apt-get install -y tigervnc-standalone-server",
        ].join("\n");

        expect(parseSshBrowserProbe({ output })).toEqual({
            browsers: [
                { path: "/usr/bin/google-chrome-stable", version: "Google Chrome 159.0.8154.58" },
                { path: "/usr/bin/chromium", version: "Chromium 156.0.8078.149 built on Debian GNU/Linux 13 (trixie)" },
            ],
            xvnc: null,
            xauth: "/usr/bin/xauth",
            report: {
                state: "needs_root",
                message: "This server is missing: tigervnc-standalone-server.",
                root_command: "apt-get install -y tigervnc-standalone-server",
            },
        });
    });

    test("keeps a browser with no version, drops relative paths and repeats", () => {
        const output = [
            "COBBLE_BROWSER_FOUND=/usr/bin/chromium\t",
            "COBBLE_BROWSER_FOUND=/usr/bin/chromium\tChromium 1",
            "COBBLE_BROWSER_FOUND=chromium\tChromium 1",
            "COBBLE_BROWSER_XVNC=/usr/bin/Xvnc",
            "COBBLE_BROWSER_STATE=none",
            "COBBLE_BROWSER_MESSAGE=Found 1 browser(s).",
        ].join("\n");

        const probe = parseSshBrowserProbe({ output });

        expect(probe.browsers).toEqual([{ path: "/usr/bin/chromium", version: "" }]);
        expect(probe.xvnc).toBe("/usr/bin/Xvnc");
        expect(probe.report?.state).toBe("none");
    });

    test("has no report when the script never finished", () => {
        expect(parseSshBrowserProbe({ output: "bash: not found" })).toEqual({ browsers: [], xvnc: null, xauth: null, report: null });
    });
});
