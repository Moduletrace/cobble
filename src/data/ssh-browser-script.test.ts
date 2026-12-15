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

    test("gives Node longer than its default 250 ms to connect, when it takes the flag", () => {
        const script = sshBrowserScript({ mode: "install" });
        const helper = script.match(/^node_network_options\(\) \{[\s\S]*?^\}$/m)?.[0];

        expect(helper).toBeTruthy();

        const probe = `CONNECT_ATTEMPT_MS=${AppData.SshBrowserConnectAttemptMs}\n${helper}\n`;
        const run = (node: string) =>
            Bun.spawnSync(["bash", "-c", `${probe}NODE=${node}; node_network_options; printf %s "\${NODE_OPTIONS:-}"`], {
                env: { PATH: process.env.PATH, NODE_OPTIONS: "--max-old-space-size=512" },
            })
                .stdout.toString()
                .trim();

        const node = Bun.which("node");

        if (node) {
            expect(run(node)).toBe(
                `--network-family-autoselection-attempt-timeout=${AppData.SshBrowserConnectAttemptMs} --max-old-space-size=512`,
            );
        }

        expect(run("false")).toBe("--max-old-space-size=512");
        // Once where install finds its Node, once where check and start
        // read it back from env.sh.
        expect(script.match(/^\s*node_network_options$/gm)?.length).toBe(2);
    });

    test("probe lists the server's browsers once each, leaves Snap builds out, and asks root for the screen", () => {
        const root = Bun.spawnSync(["mktemp", "-d"]).stdout.toString().trim();
        const bin = path.join(root, "bin");
        const script = (body: string) => `#!/bin/sh\n${body}\n`;
        const write = (name: string, body: string) => {
            Bun.write(path.join(bin, name), script(body));
            Bun.spawnSync(["chmod", "+x", path.join(bin, name)]);
        };

        // Only the probe's own tools beside the fakes, so the machine's real
        // browsers and Xvnc stay out of it.
        const tools = path.join(root, "tools");

        Bun.spawnSync(["mkdir", "-p", bin, tools]);

        for (const tool of ["readlink", "head", "grep", "tr", "sed", "timeout", "cat"]) {
            const found = Bun.which(tool);

            if (found) Bun.spawnSync(["ln", "-s", found, path.join(tools, tool)]);
        }

        write("google-chrome-stable", 'echo "Google Chrome 159.0"');
        Bun.spawnSync(["ln", "-s", path.join(bin, "google-chrome-stable"), path.join(bin, "google-chrome")]);
        write("chromium-browser", "exec /snap/bin/chromium \"$@\"");

        const env = { HOME: root, PATH: `${bin}:${tools}` };
        const probe = (extra_env = {}) =>
            Bun.spawnSync([Bun.which("bash")!, "-c", sshBrowserScript({ mode: "probe" })], { env: { ...env, ...extra_env } }).stdout.toString();

        const without_screen = probe();

        expect(without_screen.match(/^COBBLE_BROWSER_FOUND=.*$/gm)).toEqual([
            `COBBLE_BROWSER_FOUND=${bin}/google-chrome-stable\tGoogle Chrome 159.0`,
        ]);
        expect(without_screen).toContain("COBBLE_BROWSER_STATE=needs_root");
        expect(without_screen).toContain("tigervnc-standalone-server");

        write("Xvnc", 'echo "-rfbunixpath path"');
        write("xauth", "true");

        const with_screen = probe();

        expect(with_screen).toContain(`COBBLE_BROWSER_XVNC=${bin}/Xvnc`);
        expect(with_screen).toContain("COBBLE_BROWSER_STATE=none");

        Bun.spawnSync(["rm", "-rf", root]);
    });

    test("install refuses a browser that isn't on the server", () => {
        const home = Bun.spawnSync(["mktemp", "-d"]).stdout.toString().trim();
        const result = Bun.spawnSync(["bash", "-c", sshBrowserScript({ mode: "install", binary: "/nowhere/chrome" })], {
            env: { HOME: home, PATH: process.env.PATH },
        });

        expect(result.stdout.toString()).toContain("COBBLE_BROWSER_STATE=failed");
        expect(result.stdout.toString()).toContain("/nowhere/chrome isn't an installed browser");
        Bun.spawnSync(["rm", "-rf", home]);
    });

    test("launches the browser itself, with no automation flags, and attaches Playwright MCP over CDP", () => {
        const script = sshBrowserScript({ mode: "start" });

        expect(script).toContain('--remote-debugging-port="$CDP"');
        expect(script).toContain('--cdp-endpoint "http://127.0.0.1:$CDP"');
        expect(script).not.toContain("--enable-automation");
        expect(script).not.toContain("--headless");
        expect(script).toContain('-rfbunixpath "$DIR/vnc.sock" -rfbunixmode 0600');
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
