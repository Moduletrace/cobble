import { describe, expect, test } from "bun:test";
import parseSshBrowserReport from "./parse-ssh-browser-report";

describe("parseSshBrowserReport", () => {
    test("reads the state, message and root command at the end", () => {
        const output = [
            "Installing Chromium ...",
            "",
            "COBBLE_BROWSER_STATE=needs_root",
            "COBBLE_BROWSER_MESSAGE=Chromium needs system libraries only root can install.",
            "COBBLE_BROWSER_ROOT=PLAYWRIGHT_BROWSERS_PATH='/home/a/x' '/usr/bin/node' '/home/a/cli.js' install-deps chromium",
        ].join("\n");

        expect(parseSshBrowserReport({ output })).toEqual({
            state: "needs_root",
            message: "Chromium needs system libraries only root can install.",
            root_command: "PLAYWRIGHT_BROWSERS_PATH='/home/a/x' '/usr/bin/node' '/home/a/cli.js' install-deps chromium",
        });
    });

    test("only a root command for needs_root", () => {
        const output = "COBBLE_BROWSER_STATE=ready\nCOBBLE_BROWSER_MESSAGE=ok\nCOBBLE_BROWSER_ROOT=x";

        expect(parseSshBrowserReport({ output })?.root_command).toBeNull();
    });

    test("nothing when the script never reported or reported nonsense", () => {
        expect(parseSshBrowserReport({ output: "bash: not found" })).toBeNull();
        expect(parseSshBrowserReport({ output: "COBBLE_BROWSER_STATE=bogus" })).toBeNull();
    });

    test("the last report wins", () => {
        const output = "COBBLE_BROWSER_STATE=failed\nCOBBLE_BROWSER_MESSAGE=a\nCOBBLE_BROWSER_STATE=ready\nCOBBLE_BROWSER_MESSAGE=b";

        expect(parseSshBrowserReport({ output })).toEqual({ state: "ready", message: "b", root_command: null });
    });
});
