import { expect, test } from "bun:test";
import openCodeSession from "./opencode-session";

function fixture() {
    const sent: { id: number; method: string; params: any }[] = [];
    let output!: ReadableStreamDefaultController<Uint8Array>;
    const stdout = new ReadableStream<Uint8Array>({ start(controller) { output = controller; } });
    const stdin = {
        write(line: string) { sent.push(JSON.parse(line)); },
        flush() {},
    } as unknown as Bun.FileSink;
    const session = openCodeSession({ cwd: "/tmp/example", model: "opencode/free", stdout, stdin });
    const emit = (event: object) => output.enqueue(new TextEncoder().encode(JSON.stringify(event) + "\n"));
    emit({ id: 1, result: { protocolVersion: 1 } });
    emit({ id: 2, result: { sessionId: "empty" } });
    emit({ id: 3, result: { configOptions: [{ id: "model", currentValue: "opencode/free" }] } });
    return { session, emit, sent };
}

test("ACP starts and selects the model before receiving any chat content", async () => {
    const { session, emit, sent } = fixture();
    await Bun.sleep(5);
    expect(sent.map((s) => s.method)).toEqual(["initialize", "session/new", "session/set_config_option"]);
    expect(sent[2]?.params.value).toBe("opencode/free");
    session.submit("Hello");
    expect(sent[3]?.params.sessionId).toBe("empty");
    expect(sent[3]?.params.prompt[0].text).toContain("Hello");
    for (const sessionId of ["other", "empty"]) {
        emit({ method: "session/update", params: { sessionId, update: {
            sessionUpdate: "agent_message_chunk", content: { type: "text", text: "OK" },
        } } });
    }
    emit({ id: 4, result: { stopReason: "end_turn", usage: { inputTokens: 10, cachedReadTokens: 3, outputTokens: 2 } } });
    expect(await session.answer).toEqual({ text: "OK", usage: { prompt_tokens: 13, cached_tokens: 3, completion_tokens: 2 } });
});

test("ACP holds an early send through initialization and never approves a native request", async () => {
    const { session, emit, sent } = fixture();
    session.submit("Hello");
    expect(sent).toHaveLength(1);
    emit({ method: "session/request_permission", id: 10, params: {} });
    await expect(session.answer).rejects.toThrow("native_action");
    expect(sent.map((s) => s.id)).toEqual([1, 2, 3, 4]);
});
