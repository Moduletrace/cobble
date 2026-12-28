import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import checkProcessShell from "./check-process-shell";
import parseProcessCheck from "./parse-process-check";
import startProcessShell from "./start-process-shell";
import stopProcessShell from "./stop-process-shell";

/**
 * Real processes: the shells are what the computer runs, so they are run.
 */
const root = mkdtempSync(path.join(tmpdir(), "cobble process's "));

async function sh(command: string) {
    const proc = Bun.spawn(["sh", "-c", command], { cwd: root, stdout: "pipe", stderr: "pipe" });
    const text = await new Response(proc.stdout).text();

    return { text, code: await proc.exited };
}

const at = (run_key: string) => ({ run_key, dir: path.join(root, "processes", run_key) });
const start = (run_key: string, command: string) => sh(startProcessShell({ ...at(run_key), command, wait_seconds: 1, keep_days: 14 }));
const check = async (run_key: string, log_max_bytes = 100_000) =>
    parseProcessCheck({ text: (await sh(checkProcessShell({ ...at(run_key), tail_bytes: 4000, log_max_bytes }))).text });

afterAll(async () => {
    for (const key of ["long", "tree", "big"]) await sh(stopProcessShell({ ...at(key), stop_seconds: 1 }));
    rmSync(root, { recursive: true, force: true });
});

describe("background process shells", () => {
    test("one that ends at once reports its exit code and output, in the folder it was started in", async () => {
        expect((await start("quick", `echo "it's $PWD"; echo bad >&2; exit 3`)).code).toBe(0);
        expect(await check("quick")).toEqual({ state: "exited", exit_code: 3, output: `it's ${root}\nbad` });
    });

    test("a long one outlives the shell that started it, and stopping it keeps what it printed", async () => {
        await start("long", "echo frame 1; sleep 300; echo never");
        expect(await check("long")).toEqual({ state: "running", exit_code: null, output: "frame 1" });

        expect((await sh(stopProcessShell({ ...at("long"), stop_seconds: 2 }))).code).toBe(0);
        expect(await check("long")).toEqual({ state: "exited", exit_code: 143, output: "frame 1" });
    });

    test("stopping ends children in sessions of their own, and ones that ignore TERM", async () => {
        const pid_file = path.join(root, "child.pid");

        await start("tree", `setsid bash -c 'trap "" TERM; echo $$ > child.pid; while :; do sleep 0.2; done' & wait`);
        const pid = readFileSync(pid_file, "utf8").trim();
        expect(existsSync(`/proc/${pid}`)).toBe(true);

        expect((await sh(stopProcessShell({ ...at("tree"), stop_seconds: 1 }))).code).toBe(0);
        expect(existsSync(`/proc/${pid}`)).toBe(false);
    });

    test("a pid another process has now, or no folder, reads as gone", async () => {
        await sh(`mkdir -p '${at("reused").dir.split("'").join(`'\\''`)}'`);
        writeFileSync(path.join(at("reused").dir, "pid"), String(process.pid));
        expect((await check("reused"))?.state).toBe("gone");
        expect((await check("missing"))?.state).toBe("gone");
    });

    test("a long log is cut to its end while it runs, and it goes on writing there", async () => {
        await start("big", `for i in $(seq 1 2000); do echo "line $i"; done; sleep 2; echo after; sleep 300`);
        expect((await check("big", 4000))?.output).toEndWith("line 2000");
        await Bun.sleep(2000);
        const later = await check("big", 4000);
        expect(later?.output).toEndWith("line 2000\nafter");
        expect(later?.output.includes("\0")).toBe(false);
    }, 10_000);

    test("a progress bar's line reads as it last stood, and other text is no answer", () => {
        expect(parseProcessCheck({ text: "COBBLE_PROCESS_STATE running -\n1%\r50%\r99%" })?.output).toBe("99%");
        expect(parseProcessCheck({ text: "sh: not found" })).toBeNull();
    });
});
