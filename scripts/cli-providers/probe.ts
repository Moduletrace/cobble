import { z } from "zod";
import sendReplyTool from "@/src/harness/tools/bot/send-reply-tool";
import runToolCall from "@/src/harness/tools/run-tool-call";
import toolDefinition from "@/src/harness/tools/tool-definition";
import type { HarnessMessage, HarnessTool } from "@/src/harness/types";
import { CliFailure, type Provider } from "../../cli-providers/response";
import { turn } from "../../cli-providers/turn";
import { kind } from "../../packages/cli-provider-protocol";

export async function probe(provider: Provider, model: string, signal: AbortSignal) {
    const code = crypto.randomUUID().slice(0, 8);
    const tools: HarnessTool[] = [
        { name: "read_memory", description: "Read the saved reference code.", schema: z.object({}), run: async () => code },
        sendReplyTool({ user_id: 1, session_id: 1, bot_id: 1, computers: [], plan_mode: true }),
    ];
    const messages: HarnessMessage[] = [
        { role: "system", content: "Use read_memory first, then send_reply with status done and the code in message." },
        { role: "user", content: "What is my saved reference code?" },
    ];
    const deadline = Date.now() + 180_000;
    const metrics = [];
    for (const step of ["read_memory", "send_reply", "text"]) {
        const started = Date.now();
        const result = await turn({
            provider, account: process.env.CLI_ACCOUNT || undefined, model, deadline, signal,
            messages: step === "text" ? [{ role: "user", content: "Respond with only the word OK." }] : messages,
            tools: step === "text" ? [] : tools.map(tool => toolDefinition({ tool })),
        });
        metrics.push({ step, duration_ms: Date.now() - started, usage: result.usage });
        if (step === "text") {
            if (result.tool_calls.length || result.text?.trim() !== "OK") throw new Error("text");
            break;
        }
        const [call] = result.tool_calls;
        if (!call || call.name !== step || result.tool_calls.length !== 1) throw new Error(step);
        const output = await runToolCall({ call, tools, signal });
        if (!output.ok) throw new Error(step);
        if (step === "send_reply") {
            const args = JSON.parse(call.arguments);
            if (args.status !== "done" || typeof args.message !== "string" || !args.message.includes(code))
                throw new Error("missing tool result");
        }
        messages.push({ role: "assistant", content: result.text, tool_calls: result.tool_calls },
            { role: "tool", tool_call_id: call.id, content: output.text });
    }
    return metrics;
}

if (import.meta.main) {
    const [, , provider, model, repeats = "1"] = Bun.argv;
    if (!kind.safeParse(provider).success || !model || !/^(?:[1-9]|1\d|20)$/.test(repeats))
        throw new Error(`Expected ${kind.options.join("|")} MODEL [1-20] (CLI_ACCOUNT names an account)`);
    const controller = new AbortController();
    process.once("SIGINT", () => controller.abort());
    for (let i = 1; i <= Number(repeats); i++) {
        try {
            const metrics = await probe(kind.parse(provider), model, controller.signal);
            console.log(JSON.stringify({ provider, run: i, metrics }));
        } catch (error) {
            const failure = error instanceof CliFailure ? error.kind : "scenario_failed";
            console.error(JSON.stringify({ provider, run: i, failure }));
            process.exitCode = 1;
            if (controller.signal.aborted || ["authentication", "rate_limit", "process"].includes(failure)) break;
        }
    }
}
