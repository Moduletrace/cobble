import { mkdtemp, rm } from "node:fs/promises";
import type { HarnessChatParams, HarnessChatResult } from "@/src/harness/types";
import { CliFailure, failure, finish, parseWith, type Provider } from "./response";
import { accountFor, ensureAccountDir } from "./accounts";
import { drivers } from "./drivers";
import { TurnRules } from "./drivers/shared";
import { claimStandby, refillStandby } from "./standby";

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

// Only regenerate a rejected proposal. No Cobble call has been dispatched yet.
export async function recoverToolTurn(tools: Turn["tools"], generate: (retry: boolean) => Promise<HarnessChatResult>) {
    if (!tools?.length) return generate(false);
    let previous: HarnessChatResult["usage"];
    for (const retry of [false, true]) {
        try {
            const result = await generate(retry);
            // A completed explanation may legitimately quote a CLI error.
            const blocked = result.tool_calls.every(call =>
                call.name === "send_reply" && /"status"\s*:\s*"blocked"/.test(call.arguments));
            const report = [result.text, ...result.tool_calls.map(call => call.arguments)].join(" ");
            if (blocked && /no such tool available/i.test(report) &&
                tools.some(tool => tool.name !== "send_reply" && report.includes(tool.name))) {
                previous = result.usage;
                continue;
            }
            if (previous) {
                const usage = { ...result.usage };
                for (const key of ["prompt_tokens", "completion_tokens", "cached_tokens", "cost"] as const) {
                    if (previous[key] !== undefined) usage[key] = (usage[key] ?? 0) + previous[key];
                }
                return { ...result, usage };
            }
            return result;
        } catch (error) {
            if (!(error instanceof CliFailure && error.kind === "native_action")) throw error;
        }
    }
    throw new CliFailure("native_action");
}

export async function turn(params: Turn) {
    return recoverToolTurn(params.tools, retry => generateTurn(params, retry));
}

// Each attempt gets a fresh process group and private directory, sharing the original deadline.
async function generateTurn({ provider, account, model, messages, tools = [], signal, deadline }: Turn, retry: boolean) {
    if (messages.some(m => Array.isArray(m.content) && m.content.some(p => p.type !== "text")))
        throw new Error("Prepare media before CLI generation");
    if (!SafeModel.test(model)) throw new Error("Invalid model name");
    const driver = drivers[provider];
    const correction = retry
        ? "The previous attempt used the CLI tool interface. No Cobble tool ran. Return only the JSON envelope. Put the intended call in tool_calls with JSON-string arguments. Never call a native tool.\n"
        : "";
    const prompt = `${correction}${TurnRules}\n${JSON.stringify({ messages, tools })}`;
    const target = { provider, account, model };
    if (signal.aborted) throw new CliFailure("cancelled");
    if (!Number.isFinite(deadline) || deadline <= Date.now() || deadline - Date.now() > 2147483647)
        throw new CliFailure("timeout");
    const ready = claimStandby(target);
    const cwd = ready?.cwd ?? await mkdtemp("/tmp/cobble-cli-");
    try {
        const launch = async () => {
            await ensureAccountDir(provider, account);
            const identity = await accountFor(provider, account);
            const plan = await driver.turn({ model, prompt, cwd, account: identity });
            if (signal.aborted) throw new CliFailure("cancelled");
            if (deadline <= Date.now()) throw new CliFailure("timeout");
            return Bun.spawn(plan.argv, {
                cwd, detached: true, env: identity.env,
                stdin: plan.stdin === undefined ? "ignore" : new Blob([plan.stdin]), stdout: "pipe", stderr: "pipe",
            });
        };
        const child = ready?.child ?? await launch();
        const remaining = deadline - Date.now();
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
            const full = Buffer.concat(chunks).toString();
            if (stream === child.stderr && driver.watch && full && !full.endsWith("\n")) {
                const problem = driver.watch(full + "\n");
                if (problem) stop(problem);
            }
            return full;
        }
        try {
            const errors = read(child.stderr, driver.watch && (text => {
                const found = driver.watch!(text.slice(0, text.lastIndexOf("\n") + 1));
                if (found) stop(found);
            }));
            if (ready?.session) {
                ready.session.submit(prompt);
                try {
                    return finish(await ready.session.answer);
                } catch (error) {
                    throw stopped ?? error;
                } finally {
                    stop();
                    await errors;
                }
            }
            if (ready) {
                ready.child.stdin.write(ready.prefix + prompt);
                void Promise.resolve(ready.child.stdin.end()).catch(() => stop(new CliFailure("process")));
            }
            const [code, stdout, stderr] = await Promise.all([
                child.exited,
                read(child.stdout, driver.complete && (text => { if (driver.complete!(text)) stop(); })),
                errors,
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
        refillStandby(target);
    }
}
