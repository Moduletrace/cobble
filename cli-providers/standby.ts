import { mkdtemp, rm } from "node:fs/promises";
import type { Provider } from "../packages/cli-provider-protocol";
import { accountFor, accountKey } from "./accounts";
import { drivers } from "./drivers";
import openCodeSession from "./opencode-session";

type Target = { provider: Provider; account?: string; model: string };
type Ready = NonNullable<Awaited<ReturnType<typeof launch>>>;
type Slot = { target: Target; timer: ReturnType<typeof setTimeout>; ready?: Ready; starting?: boolean };

// Only empty processes can wait here. A claimed process never returns to the pool.
const slots = new Map<string, Slot>();
const idleMs = 75_000;
const maxIdle = 2;

async function launch(target: Target) {
    const { provider, model, account } = target;
    const cwd = await mkdtemp("/tmp/cobble-cli-");
    try {
        const identity = await accountFor(provider, account);
        const plan = await drivers[provider].turn({ model, cwd, account: identity, prompt: "" });
        if (plan.stdin === undefined) throw new Error("CLI requires the prompt at launch");
        const argv = provider === "opencode" ? ["opencode", "acp", "--pure", "--print-logs", "--log-level", "ERROR"] : plan.argv;
        const child = Bun.spawn(argv, {
            cwd, detached: true, env: identity.env, stdin: "pipe", stdout: "pipe", stderr: "pipe",
        });
        const session = provider === "opencode" ? openCodeSession({ cwd, model, stdout: child.stdout, stdin: child.stdin }) : undefined;
        return { cwd, child, prefix: plan.stdin, session };
    } catch {
        await rm(cwd, { force: true, recursive: true });
    }
}

async function discard(ready: Ready) {
    const { child, cwd } = ready;
    if (child.exitCode === null && !child.signalCode) {
        try { process.kill(-child.pid, "SIGKILL"); } catch { child.kill(); }
    }
    await child.exited;
    await rm(cwd, { force: true, recursive: true });
}

export function forgetStandby(key: string) {
    const slot = slots.get(key);
    if (!slot) return;
    slots.delete(key);
    clearTimeout(slot.timer);
    if (slot.ready) void discard(slot.ready);
}

export function closeStandbys() {
    for (const key of slots.keys()) forgetStandby(key);
}

async function fill(key: string, slot: Slot) {
    if (slot.ready || slot.starting) return;
    slot.starting = true;
    const ready = await launch(slot.target).catch(() => undefined);
    slot.starting = false;
    if (!ready) return;
    void ready.session?.answer.catch(() => {
        if (slot.ready !== ready || slots.get(key) !== slot) return;
        slot.ready = undefined;
        return discard(ready);
    });
    if (slots.get(key) !== slot) return discard(ready);
    slot.ready = ready;
    void ready.child.exited.then(() => {
        if (slot.ready !== ready || slots.get(key) !== slot) return;
        slot.ready = undefined;
        return discard(ready);
    });
}

export function warmStandby(target: Target) {
    // agy takes its prompt in argv and cannot wait on an open pipe.
    if (target.provider === "antigravity") return;
    const key = accountKey(target.provider, target.account);
    let slot = slots.get(key);
    if (slot && slot.target.model !== target.model) {
        forgetStandby(key);
        slot = undefined;
    }
    if (slot) clearTimeout(slot.timer);
    slots.delete(key);
    if (slots.size >= maxIdle) forgetStandby(slots.keys().next().value!);
    const timer = setTimeout(() => forgetStandby(key), idleMs);
    slot ??= { target, timer };
    slot.timer = timer;
    slots.set(key, slot);
    return fill(key, slot);
}

export function claimStandby(target: Target) {
    const key = accountKey(target.provider, target.account);
    const slot = slots.get(key);
    if (!slot?.ready || slot.target.model !== target.model) return;
    const ready = slot.ready;
    slot.ready = undefined;
    if (ready.child.exitCode !== null || ready.child.signalCode) {
        void discard(ready);
        return;
    }
    return ready;
}

export function refillStandby(target: Target) {
    const key = accountKey(target.provider, target.account);
    const slot = slots.get(key);
    if (slot && slot.target.model === target.model) void fill(key, slot);
}
