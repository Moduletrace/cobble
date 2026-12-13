import { describe, expect, test } from "bun:test";
import { readFileSync } from "fs";
import path from "path";
import { AppData } from "./app-data";
import sshBrowserScript, { type SshBrowserScriptMode } from "./ssh-browser-script";

const modes: SshBrowserScriptMode[] = ["install", "check", "start", "stop", "remove"];

describe("sshBrowserScript", () => {
    for (const mode of modes) {
        test(`${mode} is valid bash`, () => {
            const result = Bun.spawnSync(["bash", "-n"], { stdin: Buffer.from(sshBrowserScript({ mode })) });

            expect(result.stderr.toString()).toBe("");
            expect(result.exitCode).toBe(0);
        });
    }

    test("installs the computer image's Playwright MCP", () => {
        const dockerfile = readFileSync(path.join(import.meta.dir, "../../computer/Dockerfile"), "utf8");
        const version = dockerfile.match(/^ARG PLAYWRIGHT_MCP_VERSION=(\S+)$/m)?.[1];

        expect(version).toBe(AppData.SshBrowserMcpVersion);
    });

    test("listens on the server's loopback and answers only that address", () => {
        const script = sshBrowserScript({ mode: "start" });

        expect(script).toContain('--host 127.0.0.1 --port "$PORT" --allowed-hosts "127.0.0.1:$PORT"');
        expect(script).not.toContain("0.0.0.0");
    });

    test("check and start report a server with nothing set up as not set up", () => {
        for (const mode of ["check", "start"] as const) {
            const home = Bun.spawnSync(["mktemp", "-d"]).stdout.toString().trim();
            const result = Bun.spawnSync(["bash", "-c", sshBrowserScript({ mode })], { env: { HOME: home, PATH: process.env.PATH } });

            expect(result.stdout.toString()).toContain("COBBLE_BROWSER_STATE=none");
            Bun.spawnSync(["rm", "-rf", home]);
        }
    });
});
