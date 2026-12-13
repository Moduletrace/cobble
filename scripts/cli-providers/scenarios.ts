import { z } from "zod";
import sendReplyTool from "@/src/harness/tools/bot/send-reply-tool";
import runToolCall from "@/src/harness/tools/run-tool-call";
import toolDefinition from "@/src/harness/tools/tool-definition";
import type { HarnessMessage, HarnessTool, HarnessUsage } from "@/src/harness/types";
import { CliFailure, type Provider } from "../../cli-providers/response";
import { turn } from "../../cli-providers/turn";
import { kind } from "../../packages/cli-provider-protocol";

export const scenarios = ["reply", "memory", "deferred", "parallel", "history", "repair", "question", "plan", "large", "text"] as const;
type Scenario = typeof scenarios[number];
type Metric = { duration_ms: number; usage?: HarnessUsage };

export async function exercise(provider: Provider, model: string, signal: AbortSignal, scenario: Scenario, metrics: Metric[]) {
    const code = crypto.randomUUID().slice(0, 8);
    const second = crypto.randomUUID().slice(0, 8);
    const deadline = Date.now() + 120_000;
    const tools: HarnessTool[] = [sendReplyTool({ user_id: 1, session_id: 1, bot_id: 1, computers: [], plan_mode: true })];
    const lookup = (name: string, value: string): HarnessTool => ({
        name, description: "Read the reference code from " + name, schema: z.object({}), run: async () => value,
    });
    const messages: HarnessMessage[] = [
        { role: "system", content: "Finish with send_reply, status done, message containing the requested codes. Fetch required data before replying. No other tool alongside send_reply." },
    ];
    let request = "Report this code verbatim: " + code;
    const steps: string[][] = [];
    if (["memory", "deferred", "parallel", "large"].includes(scenario)) {
        request = "Read my reference code with read_memory and report it.";
        if (scenario === "deferred") {
            tools.push(lookup("load_tools", "read_memory is now available"));
            request = "First call load_tools with {} to unlock read_memory. " + request;
            steps.push(["load_tools"]);
        } else tools.push(lookup("read_memory", code));
        if (scenario === "large") {
            for (let i = 0; i < 80; i++) tools.push(lookup("read_archive_" + i, "unrelated"));
        }
        if (scenario === "parallel") {
            tools.push(lookup("read_notes", second));
            request = "Call read_memory and read_notes together in one turn, then report both codes.";
            steps.push(["read_memory", "read_notes"]);
        } else steps.push(["read_memory"]);
    }
    if (scenario === "history") {
        messages.push({ role: "user", content: "Remember the first code " + code });
        for (let i = 0; i < 100; i++) messages.push({ role: "assistant", content: "Recorded." },
            { role: "user", content: "Additional unrelated note " + i + " " + second });
        messages.push({ role: "assistant", content: "Recorded." });
        request = "Report the first code only.";
    }
    if (scenario === "question") {
        tools.push({ name: "ask_user", description: "Ask a question to clarify a choice.",
            schema: z.object({ question: z.string().min(1) }), run: async () => "Question recorded" });
        request = "Ask me whether to use red or blue via ask_user only. Stop after the question.";
        messages[0] = { role: "system", content: "End this turn with only ask_user." };
    }
    messages.push({ role: "user", content: request });
    if (scenario === "repair" || scenario === "plan") {
        const call = { id: "call_bad", name: "send_reply", arguments: scenario === "plan" ? '{"status":"working"}' : '{"message":42}' };
        const refused = await runToolCall({ call, tools, signal });
        if (refused.ok) throw new Error("invalid call accepted");
        messages.push({ role: "assistant", content: null, tool_calls: [call] },
            { role: "tool", tool_call_id: call.id, content: refused.text });
    }
    steps.push(scenario === "text" ? [] : [scenario === "question" ? "ask_user" : "send_reply"]);
    for (const expected of steps) {
        const start = Date.now();
        const result = await turn({ provider, account: process.env.CLI_ACCOUNT || undefined, model, signal, deadline,
            messages: expected.length ? messages : [{ role: "user", content: "Respond with only " + code }],
            tools: expected.length ? tools.map(tool => toolDefinition({ tool })) : [] });
        metrics.push({ duration_ms: Date.now() - start, usage: result.usage });
        const calls = result.tool_calls;
        if (calls.map(c => c.name).sort().join() !== expected.toSorted().join() ||
            new Set(calls.map(c => c.id)).size !== expected.length) throw new Error("unexpected calls");
        if (!expected.length && result.text?.trim() !== code) throw new Error("text");
        messages.push({ role: "assistant", content: result.text, tool_calls: calls });
        for (const call of calls) {
            const output = await runToolCall({ call, tools, signal });
            if (!output.ok) throw new Error("tool refused");
            if (call.name === "load_tools") tools.push(lookup("read_memory", code));
            const args = JSON.parse(call.arguments);
            if (call.name === "send_reply" && (args.status !== "done" || !args.message?.includes(code)
                || (scenario === "parallel" && !args.message.includes(second)))) throw new Error("wrong reply");
            if (call.name === "ask_user" && !(/red/i.test(args.question) && /blue/i.test(args.question)))
                throw new Error("wrong question");
            messages.push({ role: "tool", tool_call_id: call.id, content: output.text });
        }
    }
}

if (import.meta.main) {
    const [, , provider, model] = Bun.argv;
    if (!kind.safeParse(provider).success || !model)
        throw new Error(`Expected ${kind.options.join("|")} and a model (CLI_ACCOUNT names an account)`);
    const controller = new AbortController();
    process.once("SIGINT", () => controller.abort());
    for (const scenario of [...scenarios, ...scenarios]) {
        const metrics: Metric[] = [];
        let failure: string | undefined;
        try {
            await exercise(kind.parse(provider), model, controller.signal, scenario, metrics);
        } catch (error) {
            failure = error instanceof CliFailure ? error.kind : "scenario_failed";
            process.exitCode = 1;
        }
        console.log(JSON.stringify({ provider, model, scenario, metrics, failure }));
        if (controller.signal.aborted || (failure && failure !== "scenario_failed")) break;
    }
}
