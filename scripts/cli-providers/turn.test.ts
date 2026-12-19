import { expect, test } from "bun:test";
import { chmod, mkdtemp, rm } from "node:fs/promises";
import { failure } from "../../cli-providers/response";
import { command, parseTurn, turn } from "../../cli-providers/turn";

const payload = { text: null, tool_calls: Array(2).fill({ name: "read_memory", arguments: "{}" }) };
const claude = JSON.stringify({ type: "result", subtype: "success", structured_output: payload,
    usage: { input_tokens: 3, cache_creation_input_tokens: 4, cache_read_input_tokens: 5, output_tokens: 2 } });

test("normalises usage and assigns distinct IDs even to identical calls", () => {
    const result = parseTurn("claude-code", claude);
    expect(new Set(result.tool_calls.map(call => call.id)).size).toBe(2);
    expect(result.usage).toEqual({ prompt_tokens: 12, cached_tokens: 5, completion_tokens: 2 });
});

test("rejects partial, malformed and native output", async () => {
    expect(() => parseTurn("codex", '{"type":"item.completed","item":{"type":"command_execution"}}')).toThrow("native_action");
    expect(() => parseTurn("codex", '{"type":"turn.started"}')).toThrow("invalid_output");
    expect(() => parseTurn("claude-code", "{}")).toThrow("invalid_output");
    expect(failure("401 unauthorized secret").message).toBe("authentication");
    expect(failure("usage limit reached").kind).toBe("rate_limit");
    await expect(command("codex", "--help")).rejects.toThrow();
});

// Each fake lives on a private PATH in a separate Bun process.
for (const provider of ["claude-code", "codex"] as const) {
    test(provider + " runs the three-turn probe against a fake executable", async () => {
        const dir = await mkdtemp("/tmp/cobble-fake-");
        try {
            const path = dir + (provider === "codex" ? "/codex" : "/claude");
            await Bun.write(path, `#!${process.execPath}
const input = JSON.parse((await Bun.stdin.text()).trim().split("\\n").at(-1));
const last = input.messages.at(-1);
const result = input.tools.length ? {text:null, tool_calls:[last.role === "tool"
    ? {name:"send_reply", arguments:JSON.stringify({status:"done",message:last.content})}
    : {name:"read_memory", arguments:"{}"}]} : {text:"OK",tool_calls:[]};
if (Bun.argv.includes("--json")) {
    await Bun.file("schema.json").json();
    console.log(JSON.stringify({type:"item.completed",item:{type:"agent_message",text:JSON.stringify(result)}}));
    console.log(JSON.stringify({type:"turn.completed",usage:{input_tokens:12,cached_input_tokens:5}}));
} else console.log(JSON.stringify({type:"result",subtype:"success",structured_output:result}));
`);
            await chmod(path, 0o700);
            const child = Bun.spawn([process.execPath, import.meta.dir + "/probe.ts", provider, "fake"], {
                env: { PATH: dir, HOME: dir }, stdout: "pipe", stderr: "pipe",
            });
            const stderr = await new Response(child.stderr).text();
            expect(await child.exited, stderr).toBe(0);
            expect(JSON.parse(await new Response(child.stdout).text()).metrics).toHaveLength(3);
        } finally {
            await rm(dir, { recursive: true, force: true });
        }
    });
}

test("cancelled and expired turns never launch", async () => {
    const params = { provider: "codex" as const, model: "fake", messages: [], deadline: 0 };
    await expect(turn({ ...params, signal: AbortSignal.abort() })).rejects.toThrow("cancelled");
    await expect(turn({ ...params, signal: new AbortController().signal })).rejects.toThrow("timeout");
});

test("aborting a running turn closes pipes held by descendants", async () => {
    const dir = await mkdtemp("/tmp/cobble-stop-");
    try {
        await Bun.write(dir + "/codex", "#!/bin/sh\n/bin/sleep 3 &\necho ready > \"$HOME/ready\"\nwait\n");
        await chmod(dir + "/codex", 0o700);
        const child = Bun.spawn([process.execPath, "-e", `
            import { turn } from "../../cli-providers/turn";
            const controller = new AbortController();
            const check = setInterval(async () => {
                if (await Bun.file(process.env.HOME + "/ready").exists()) controller.abort();
            }, 10);
            try {
                await turn({ provider: "codex", model: "fake", messages: [],
                    deadline: Date.now() + 2000, signal: controller.signal });
            } catch (error) { console.log(error.kind); }
            finally { clearInterval(check); }
        `], { cwd: import.meta.dir, env: { PATH: dir, HOME: dir }, stdout: "pipe" });
        const start = Date.now();
        expect((await new Response(child.stdout).text()).trim()).toBe("cancelled");
        expect(Date.now() - start).toBeLessThan(2000);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});

test("Codex keeps inclusive input counts and forwards invalid arguments for Cobble to correct", () => {
    const reply = { text: null, tool_calls: [{ name: "send_reply", arguments: "{" }] };
    const events = [
        { type: "thread.started", thread_id: "example" },
        { type: "turn.started" },
        { type: "item.completed", item: { type: "agent_message", text: JSON.stringify(reply) } },
        { type: "turn.completed", usage: { input_tokens: 15, cached_input_tokens: 10, output_tokens: 4 } },
    ];
    const result = parseTurn("codex", events.map(event => JSON.stringify(event)).join("\n"));
    expect(result.usage).toEqual({ prompt_tokens: 15, cached_tokens: 10, completion_tokens: 4 });
    expect(result.tool_calls[0]?.arguments).toBe("{");
});

test("provider errors do not echo private diagnostics", () => {
    const error = JSON.stringify({ type: "turn.failed", error: { message: "usage limit reached: secret" } });
    expect(() => parseTurn("codex", error)).toThrow(/^rate_limit$/);
    const auth = JSON.stringify({ type: "result", is_error: true, result: "Not logged in: secret" });
    expect(() => parseTurn("claude-code", auth)).toThrow(/^authentication$/);
});

test("Claude receives a draft-7 schema for the same response envelope", async () => {
    const args = await command("claude-code", "sonnet");
    const schema = JSON.parse(args[args.indexOf("--json-schema") + 1]!);
    expect(schema.$schema).toContain("draft-07");
    expect(schema.required).toEqual(["text", "tool_calls"]);
    expect(schema.properties.tool_calls.items.required).toEqual(["name", "arguments"]);
});

/**
 * A fake of each newer CLI on a private PATH: it reads the transcript the
 * way the real one does (stdin or agy's -p argument) and answers
 * in that CLI's own format. `extra` is code run after the answer.
 */
const NewCliFakes: Record<string, { binary: string; transcript: string; answer: string }> = {
    opencode: { binary: "opencode", transcript: "await Bun.stdin.text()",
        answer: `console.error('level=ERROR message="stream error" error.error="AI_APICallError: temporary failure"');
await Bun.sleep(100);
console.log(JSON.stringify({type:"text",part:{text:JSON.stringify(result)}}));
console.log(JSON.stringify({type:"step_finish",part:{tokens:{input:12,output:2,cache:{read:0,write:0}}}}));` },
    pi: { binary: "pi", transcript: "await Bun.stdin.text()",
        answer: `console.log(JSON.stringify({type:"message_end",message:{role:"assistant",stopReason:"stop",content:[{type:"text",text:JSON.stringify(result)}],usage:{input:12,output:2}}}));` },
    "qwen-code": { binary: "qwen", transcript: "await Bun.stdin.text()",
        answer: `console.log(JSON.stringify([{type:"result",subtype:"success",structured_output:result,usage:{input_tokens:12,output_tokens:2}}]));
await Bun.sleep(60000); // Qwen's memory work after its answer: never waited for.` },
    "minimax-code": { binary: "mcode", transcript: "await Bun.stdin.text()",
        answer: `if (Bun.argv.includes("off")) process.exit(9);
console.log(JSON.stringify({schemaVersion:1,type:"exec.result",status:"succeeded",output:JSON.stringify(result),usage:{inputTokens:12,outputTokens:2}}));` },
    copilot: { binary: "copilot", transcript: "await Bun.stdin.text()",
        answer: `console.log(JSON.stringify({type:"assistant.message",data:{messageId:"m",content:JSON.stringify(result),toolRequests:[]}}));
await Bun.write(Bun.argv[Bun.argv.indexOf("--usage-output-file") + 1], JSON.stringify({modelMetrics:{fake:{usage:{inputTokens:12,outputTokens:2,cacheReadTokens:0}}}}));` },
    antigravity: { binary: "agy", transcript: `Bun.argv[Bun.argv.indexOf("-p") + 1]`,
        answer: `console.log(JSON.stringify({status:"SUCCESS",structured_output:result,usage:{input_tokens:12,output_tokens:2}}));` },
};

for (const [provider, fake] of Object.entries(NewCliFakes)) {
    test(provider + " answers a turn through its fake executable", async () => {
        const dir = await mkdtemp("/tmp/cobble-fake-");
        try {
            await Bun.write(dir + "/" + fake.binary, `#!${process.execPath}
const input = JSON.parse((${fake.transcript}).trim().split("\\n").at(-1));
const result = {text:"seen " + input.messages.at(-1).content, tool_calls:[{name:"read_memory",arguments:"{}"}]};
${fake.answer}
`);
            await chmod(dir + "/" + fake.binary, 0o700);
            const started = Date.now();
            const child = Bun.spawn([process.execPath, "-e", `
                const { turn } = await import(${JSON.stringify(import.meta.dir + "/../../cli-providers/turn")});
                const result = await turn({ provider: ${JSON.stringify(provider)}, account: ${JSON.stringify("e".repeat(32))}, model: "fake",
                    messages: [{ role: "user", content: "hello" }], tools: [], signal: new AbortController().signal, deadline: Date.now() + 30000 });
                console.log(JSON.stringify(result));
            `], { env: { PATH: dir, HOME: dir }, stdout: "pipe", stderr: "pipe" });
            const stderr = await new Response(child.stderr).text();
            expect(await child.exited, stderr).toBe(0);
            const result = JSON.parse(await new Response(child.stdout).text());
            expect(result.text).toBe("seen hello");
            expect(result.tool_calls[0].name).toBe("read_memory");
            expect(result.usage.prompt_tokens).toBe(12);
            expect(Date.now() - started).toBeLessThan(20000);
        } finally {
            await rm(dir, { recursive: true, force: true });
        }
    }, 30000);
}

test("opencode retrying a refused call forever is stopped as soon as it logs the refusal", async () => {
    const dir = await mkdtemp("/tmp/cobble-fake-");
    try {
        await Bun.write(dir + "/opencode", `#!${process.execPath}
console.error('level=ERROR message="stream error" error.error="AI_APICallError: temporary failure"');
process.stderr.write("level=ERROR service=llm stream error: ");
await Bun.sleep(100);
console.error("Free usage limit reached. Free models work in OpenCode (https://opencode.ai)");
await Bun.sleep(60000);
`);
        await chmod(dir + "/opencode", 0o700);
        const started = Date.now();
        const child = Bun.spawn([process.execPath, "-e", `
            const { turn } = await import(${JSON.stringify(import.meta.dir + "/../../cli-providers/turn")});
            await turn({ provider: "opencode", account: ${JSON.stringify("e".repeat(32))}, model: "opencode/free", messages: [],
                tools: [], signal: new AbortController().signal, deadline: Date.now() + 30000 }).catch(error => console.log(error.message));
        `], { env: { PATH: dir, HOME: dir }, stdout: "pipe", stderr: "pipe" });
        expect((await new Response(child.stdout).text()).trim()).toBe("rate_limit");
        expect(Date.now() - started).toBeLessThan(15000);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
}, 30000);
