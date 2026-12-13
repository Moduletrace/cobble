import { mkdtemp, rm } from "node:fs/promises";
import type { HarnessChatParams } from "@/src/harness/types";
import { CliFailure, failure, parseWith, type Provider } from "./response";
import { accountFor, ensureAccountDir } from "./accounts";
import { drivers } from "./drivers";
import { TurnRules } from "./drivers/shared";

type Turn = Pick<HarnessChatParams, "messages" | "tools" | "signal"> & {
    provider: Provider;
    account?: string;
    model: string;
    deadline: number;
};

const SafeModel = /^[\w][\w.:/-]{0,255}(\[1m\])?$/;

/** One CLI's stdout read into a reply (tests and the probe scripts). */
export function parseTurn(provider: Provider, stdout: string) {
    return parseWith(drivers[provider].parse, stdout);
}

/** The command a turn runs, without the transcript (tests). */
export async function command(provider: Provider, model: string) {
    if (!SafeModel.test(model)) throw new Error("Invalid model name");
    const cwd = await mkdtemp("/tmp/cobble-cli-");
    try {
        return (await drivers[provider].turn({ model, prompt: "", cwd, account: await accountFor(provider) })).argv;
    } finally {
        await rm(cwd, { force: true, recursive: true });
    }
}

// A fresh Linux process group and private directory per turn. Never inherit app secrets.
export async function turn({ provider, account, model, messages, tools = [], signal, deadline }: Turn) {
    if (messages.some(m => Array.isArray(m.content) && m.content.some(p => p.type !== "text")))
        throw new Error("Prepare media before CLI generation");
    if (!SafeModel.test(model)) throw new Error("Invalid model name");
    const driver = drivers[provider];
    const prompt = `${TurnRules}\n${JSON.stringify({ messages, tools })}`;
    const cwd = await mkdtemp("/tmp/cobble-cli-");
    try {
        if (signal.aborted) throw new CliFailure("cancelled");
        const remaining = deadline - Date.now();
        if (!Number.isFinite(remaining) || remaining <= 0 || remaining > 2147483647)
            throw new CliFailure("timeout");
        await ensureAccountDir(provider, account);
        const identity = await accountFor(provider, account);
        const plan = await driver.turn({ model, prompt, cwd, account: identity });
        const child = Bun.spawn(plan.argv, {
            cwd, detached: true, env: identity.env,
            stdin: plan.stdin === undefined ? "ignore" : new Blob([plan.stdin]), stdout: "pipe", stderr: "pipe",
        });
        let stopped: CliFailure | undefined;
        // The answer was complete and the CLI was only finishing its own work.
        let answered = false;
        function stop(reason?: CliFailure) {
            if (stopped || answered) return;
            if (reason) stopped = reason;
            else answered = true;
            try { process.kill(-child.pid, "SIGKILL"); } catch { child.kill(); }
        }
        const abort = () => stop(new CliFailure("cancelled"));
        signal.addEventListener("abort", abort, { once: true });
        const timer = setTimeout(() => stop(new CliFailure("timeout")), remaining);
        async function read(stream: ReadableStream<Uint8Array>, onText?: (text: string) => void) {
            const chunks: Uint8Array[] = [];
            const decoder = new TextDecoder();
            let size = 0;
            let text = "";
            for await (const chunk of stream) {
                size += chunk.length;
                if (size > 4 * 1024 * 1024) {
                    stop(new CliFailure("output_limit"));
                    break;
                }
                chunks.push(chunk);
                if (onText) {
                    text += decoder.decode(chunk, { stream: true });
                    onText(text);
                }
            }
            return Buffer.concat(chunks).toString();
        }
        try {
            const [code, stdout, stderr] = await Promise.all([
                child.exited,
                read(child.stdout, driver.complete && (text => { if (driver.complete!(text)) stop(); })),
                read(child.stderr, driver.watch && (text => { const found = driver.watch!(text); if (found) stop(found); })),
            ]);
            if (stopped) throw stopped;
            if (code !== 0 && !answered) {
                // A driver that can tell what went wrong from the output says so first.
                try { parseTurn(provider, stdout); } catch (error) {
                    if (error instanceof CliFailure && error.kind !== "invalid_output") throw error;
                }
                throw failure(stderr + "\n" + stdout);
            }
            const result = parseTurn(provider, stdout);
            if (!result.usage && driver.usage) result.usage = await driver.usage(cwd);
            return result;
        } finally {
            clearTimeout(timer);
            signal.removeEventListener("abort", abort);
            if (child.exitCode === null && !child.signalCode) stop(new CliFailure("process"));
            await child.exited;
        }
    } finally {
        await rm(cwd, { force: true, recursive: true });
    }
}
