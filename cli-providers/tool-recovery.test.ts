import { expect, test } from "bun:test";
import { CliFailure, type Provider } from "./response";
import { parseTurn, recoverToolTurn } from "./turn";

const tools = [{ name: "computer_bash", parameters: {}, description: "" }];
const call = { id: "1", name: "computer_bash", arguments: "{}" };
const answer = { text: null, tool_calls: [call] };

test("a native refusal gets one chance to request the Cobble tool", async () => {
    for (const native of [true, false]) {
        const result = await recoverToolTurn(tools, async retry => {
            if (retry) return answer;
            if (native) throw new CliFailure("native_action");
            return { text: null, tool_calls: [{ ...call, name: "send_reply", arguments: '{"status":"blocked","text":"computer_bash: No such tool available"}' }] };
        });
        expect(result).toEqual(answer);
    }
});

test("persistent native actions fail closed and unrelated failures never retry", async () => {
    for (const kind of ["native_action", "authentication"] as const) {
        let attempts = 0;
        await expect(recoverToolTurn(tools, async () => {
            attempts++;
            throw new CliFailure(kind);
        })).rejects.toThrow(kind);
        expect(attempts).toBe(kind === "native_action" ? 2 : 1);
    }
});

test("every CLI can recover from a false missing-tool report through its own output format", async () => {
    const payload = { text: "No such tool available: computer_bash", tool_calls: [] };
    const text = JSON.stringify(payload);
    const done = { type: "result", subtype: "success", structured_output: payload };
    const events = (...items: object[]) => items.map(item => JSON.stringify(item)).join("\n");
    const fixtures: Record<Provider, string> = {
        "claude-code": events(done),
        "qwen-code": JSON.stringify([done]),
        "minimax-code": events({ type: "exec.result", status: "succeeded", output: text }),
        antigravity: events({ status: "SUCCESS", structured_output: payload }),
        codex: events({ type: "item.completed", item: { type: "agent_message", text } }, { type: "turn.completed" }),
        copilot: events({ type: "assistant.message", data: { content: text } }),
        opencode: events({ type: "text", part: { text } }),
        pi: events({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text }] } }),
    };
    for (const provider of Object.keys(fixtures) as Provider[]) {
        expect(await recoverToolTurn(tools, async retry => retry ? answer : parseTurn(provider, fixtures[provider]))).toEqual(answer);
    }
});

test("a completed explanation quoting a CLI refusal passes through once", async () => {
    const done = { text: "Claude said No such tool available: computer_bash", tool_calls: [
        { ...call, name: "send_reply", arguments: '{"status":"done"}' },
    ] };
    expect(await recoverToolTurn(tools, async () => done)).toBe(done);
});
