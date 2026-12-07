import { afterAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { ServiceKeeperProtocol, ServiceKeeperScript, ServiceKeeperVersion } from "./service-keeper-script";

const root = mkdtempSync(path.join(tmpdir(), "service-keeper-"));
const work = path.join(root, "work");
const base = path.join(root, ".cobble", "services", "own");
const keeper = path.join(base, "keeper.py");
const pids = new Set<number>();

setDefaultTimeout(30_000);

mkdirSync(base, { recursive: true });
mkdirSync(work, { recursive: true });
writeFileSync(keeper, ServiceKeeperScript, { mode: 0o700 });

type Result = {
    id: number;
    pid: number | null;
    status: string;
    restarts?: number;
    exit_code?: number | null;
    health_output?: string | null;
    error: string | null;
};

type Output = { ok: boolean; services: Result[]; error?: string };

type Wanted = {
    id: number;
    command?: string;
    version?: string;
    restart_policy?: string;
    health?: { type: string; target?: string; timeout?: number; failures?: number };
};

/**
 * Runs the keeper as the app does: writes the desired state, runs the
 * script, reads its one JSON line.
 */
function check({
    services,
    protocol = ServiceKeeperProtocol,
    restart = [],
    forget = [],
}: {
    services: Wanted[];
    protocol?: number;
    restart?: number[];
    forget?: number[];
}): Output {
    writeFileSync(
        path.join(base, "desired.json"),
        JSON.stringify({
            protocol,
            version: ServiceKeeperVersion,
            stop_ms: 500,
            log_max_bytes: 4096,
            backoff_max_ms: 60000,
            restart,
            forget,
            services: services.map((item) => ({
                id: item.id,
                command: item.command ?? "sleep 60",
                cwds: [work],
                version: item.version ?? "v1",
                restart_policy: item.restart_policy ?? "always",
                health: item.health ?? { type: "none" },
            })),
        }),
    );
    const run = spawnSync("python3", [keeper], { encoding: "utf8", timeout: 60_000 });
    const lines = run.stdout.trim().split("\n").filter(Boolean);
    const line = lines[lines.length - 1];
    if (!line) throw new Error(`The keeper printed nothing: ${run.stderr}`);
    const output = JSON.parse(line) as Output;
    for (const item of output.services) if (item.pid) pids.add(item.pid);

    return output;
}

function only(output: Output): Result {
    expect(output.ok).toBe(true);
    expect(output.services.length).toBe(1);

    return output.services[0]!;
}

function isAlive(pid: number) {
    try {
        process.kill(pid, 0);
        return true;
    } catch {
        return false;
    }
}

afterAll(() => {
    for (const pid of pids) {
        try {
            process.kill(-pid, "SIGKILL");
        } catch {}
    }
    rmSync(root, { recursive: true, force: true });
});

describe("ServiceKeeperScript", () => {
    test("starts a service and keeps the same process on the next check", () => {
        const first = only(check({ services: [{ id: 1 }] }));

        expect(first.status).toBe("running");
        expect(first.pid).toBeGreaterThan(1);

        const second = only(check({ services: [{ id: 1 }] }));

        expect(second.pid).toBe(first.pid);
        expect(second.status).toBe("running");
    });

    test("restarts it when what it runs changed, and when asked to", () => {
        const before = only(check({ services: [{ id: 1 }] }));
        const changed = only(check({ services: [{ id: 1, version: "v2" }] }));

        expect(changed.pid).not.toBe(before.pid);
        expect(isAlive(before.pid!)).toBe(false);

        const restarted = only(check({ services: [{ id: 1, version: "v2" }], restart: [1] }));

        expect(restarted.pid).not.toBe(changed.pid);
    });

    test("stops a service that is no longer wanted, and forgets its log when told", () => {
        const running = only(check({ services: [{ id: 1, version: "v2" }] }));

        expect(check({ services: [] }).services).toEqual([]);
        expect(isAlive(running.pid!)).toBe(false);
        expect(existsSync(path.join(base, "1.log"))).toBe(true);

        check({ services: [], forget: [1] });

        expect(existsSync(path.join(base, "1.log"))).toBe(false);
    });

    test("starts a service that died again, and counts it", () => {
        const first = only(check({ services: [{ id: 2, command: "sleep 2" }] }));

        expect(first.status).toBe("running");

        Bun.sleepSync(2500);

        const again = only(check({ services: [{ id: 2, command: "sleep 2" }] }));

        expect(again.pid).not.toBe(first.pid);
        expect(again.restarts).toBe(1);
        expect(again.error).toContain("exited");

        check({ services: [] });
    });

    test("on-failure leaves a clean exit stopped", () => {
        const first = only(check({ services: [{ id: 3, command: "sleep 2; exit 0", restart_policy: "on-failure" }] }));

        expect(first.status).toBe("running");

        Bun.sleepSync(2500);

        const after = only(check({ services: [{ id: 3, command: "sleep 2; exit 0", restart_policy: "on-failure" }] }));

        expect(after.status).toBe("exited");
        expect(after.exit_code).toBe(0);
        expect(after.pid).toBeNull();

        const still = only(check({ services: [{ id: 3, command: "sleep 2; exit 0", restart_policy: "on-failure" }] }));

        expect(still.status).toBe("exited");

        check({ services: [] });
    });

    test("never only reports a failed exit", () => {
        only(check({ services: [{ id: 4, command: "sleep 2; exit 3", restart_policy: "never" }] }));

        Bun.sleepSync(2500);

        const after = only(check({ services: [{ id: 4, command: "sleep 2; exit 3", restart_policy: "never" }] }));

        expect(after.status).toBe("failed");
        expect(after.exit_code).toBe(3);

        check({ services: [] });
    });

    test("a command that exits at once is reported as failed", () => {
        const result = only(check({ services: [{ id: 5, command: "echo broken; exit 1" }] }));

        expect(result.status).toBe("failed");
        expect(result.error).toContain("exited at once");
        expect(result.error).toContain("broken");

        check({ services: [] });
    });

    test("restarts a service whose health check keeps failing", () => {
        const health = { type: "command", target: "test -f ok-file", failures: 2, timeout: 5 };
        const first = only(check({ services: [{ id: 6, health }] }));

        expect(first.status).toBe("starting");

        const once = only(check({ services: [{ id: 6, health }] }));

        expect(once.pid).toBe(first.pid);
        expect(once.status).toBe("starting");

        const twice = only(check({ services: [{ id: 6, health }] }));

        expect(twice.pid).not.toBe(first.pid);
        expect(twice.restarts).toBe(1);
        expect(twice.error).toContain("failed health checks");

        writeFileSync(path.join(work, "ok-file"), "");

        const healthy = only(check({ services: [{ id: 6, health }] }));

        expect(healthy.status).toBe("running");
        expect(healthy.pid).toBe(twice.pid);

        check({ services: [] });
    });

    test("checks a TCP port", () => {
        const health = { type: "tcp", target: "1", failures: 5, timeout: 1 };
        only(check({ services: [{ id: 7, health }] }));

        const checked = only(check({ services: [{ id: 7, health }] }));

        expect(checked.health_output).toBeTruthy();
        expect(checked.status).toBe("starting");

        check({ services: [] });
    });

    test("refuses a desired state of another protocol", () => {
        const output = check({ services: [{ id: 8 }], protocol: ServiceKeeperProtocol + 1 });

        expect(output.ok).toBe(false);
        expect(output.error).toContain("don't match");
    });
});
