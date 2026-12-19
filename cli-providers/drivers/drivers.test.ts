import { mkdtemp, rm } from "node:fs/promises";
import { expect, test } from "bun:test";
import { parseTurn } from "../turn";
import { envelopeText } from "../response";
import { menuKeys } from "./shared";
import { opencodeModels } from "./opencode";
import { piModels } from "./pi";
import { antigravityModels } from "./antigravity";
import { copilotModels } from "./copilot";
import { drivers } from ".";

const envelope = { text: "Hi", tool_calls: [{ name: "read_memory", arguments: "{}" }] };
const lines = (...events: object[]) => events.map(event => JSON.stringify(event)).join("\n");

test("a reply written as text is read whole, fenced or with words around it", () => {
    const json = JSON.stringify(envelope);
    for (const text of [json, "```json\n" + json + "\n```", "Here you go: " + json + " Done."])
        expect(envelopeText(text)).toEqual(envelope);
    expect(() => envelopeText("no object here")).toThrow("invalid_output");
});

test("Claude: a Cobble tool called natively is the turn, and the CLI stops at its refusal", () => {
    const usage = { input_tokens: 2, output_tokens: 24, cache_read_input_tokens: 2204, cache_creation_input_tokens: 1051 };
    const assistant = (id: string, content: object[]) => ({ type: "assistant", message: { id, content, usage } });
    const native = [
        { type: "system", subtype: "init" },
        assistant("m1", [{ type: "text", text: "Checking Chrome." }]),
        assistant("m1", [{ type: "tool_use", name: "computer_bash", input: { computer_id: 1, command: "ps aux" } }]),
    ];
    const refusal = { type: "user", message: { content: [{ type: "tool_result", is_error: true, content: "No such tool available: computer_bash" }] } };
    // The model's message isn't over until its tool_result: a parallel call can still come.
    expect(drivers["claude-code"].complete!(lines(...native))).toBe(false);
    expect(drivers["claude-code"].complete!(lines(...native, refusal))).toBe(true);
    const result = parseTurn("claude-code", lines(...native, refusal));
    expect(result.text).toBe("Checking Chrome.");
    expect(result.tool_calls.map(call => [call.name, JSON.parse(call.arguments)])).toEqual([["computer_bash", { computer_id: 1, command: "ps aux" }]]);
    expect(result.usage).toEqual({ prompt_tokens: 3257, cached_tokens: 2204, completion_tokens: 24 });
    // Even when the model went on to answer, its first native call is the turn, never its reading of the refusal.
    const answered = { type: "result", subtype: "success", structured_output: { text: "computer_bash is missing", tool_calls: [] } };
    expect(parseTurn("claude-code", lines(...native, refusal, answered)).tool_calls[0]!.name).toBe("computer_bash");
});

test("Claude: the schema's StructuredOutput call is the answer, read from the result", () => {
    const structured = { type: "assistant", message: { id: "m2", content: [{ type: "tool_use", name: "StructuredOutput", input: envelope }] } };
    const done = { type: "user", message: { content: [{ type: "tool_result", content: "Structured output provided successfully" }] } };
    const result = { type: "result", subtype: "success", structured_output: envelope, usage: { input_tokens: 4, output_tokens: 2 } };
    expect(drivers["claude-code"].complete!(lines(structured, done))).toBe(false);
    expect(drivers["claude-code"].complete!(lines(structured, done, result))).toBe(true);
    expect(parseTurn("claude-code", lines({ type: "system", subtype: "init" }, structured, done, result)).tool_calls[0]!.name).toBe("read_memory");
    expect(() => parseTurn("claude-code", lines(structured, done))).toThrow("invalid_output");
    expect(() => parseTurn("claude-code", lines({ type: "result", subtype: "error_max_turns", is_error: false }))).toThrow("invalid_output");
});

test("OpenCode Free requires approval for reads and runs without any way to approve them", async () => {
    const driver = drivers.opencode;
    const env = driver.env("/tmp/account", "opencode");
    expect(JSON.parse(env.OPENCODE_CONFIG_CONTENT!).permission).toEqual({ "*": "deny", read: "ask" });
    expect(JSON.parse(driver.env("/tmp/account", "openai").OPENCODE_CONFIG_CONTENT!).permission).toBe("deny");
    const { argv } = await driver.turn({ model: "opencode/free", prompt: "Hello", cwd: "/tmp",
        account: { env, dir: "/tmp/account", service: "opencode" } });
    expect(argv.slice(0, 3)).toEqual(["opencode", "run", "--pure"]);
    expect(argv).toContain("--title");
    expect(argv).not.toContain("--auto");
    expect(argv).not.toContain("--interactive");
    expect(argv).not.toContain("-i");
});

test("opencode keeps native tools disabled and recognizes free usage limits in JSON and stderr", () => {
    const message = "Free usage limit reached. Free models work in OpenCode (https://opencode.ai)";
    expect(JSON.parse(drivers.opencode.env("/tmp/account").OPENCODE_CONFIG_CONTENT!).permission).toBe("deny");
    expect(() => parseTurn("opencode", lines({ type: "error", error: { data: { message } } }))).toThrow(/^rate_limit$/);
    for (const error of [{ status: 429 }, { type: "provider.free-limit" }, { data: { statusCode: 429 } }])
        expect(() => parseTurn("opencode", lines({ type: "error", error }))).toThrow(/^rate_limit$/);
    expect(drivers.opencode.watch!('level=ERROR message="stream error" error.error="AI_APICallError: ' + message + '"')?.kind)
        .toBe("rate_limit");
    expect(drivers.opencode.watch!("level=ERROR stream error: Free usage limit reached. Try again tomorrow.")?.kind)
        .toBe("rate_limit");
});

test("opencode can retry a stream error and report a specific failure later", () => {
    const transient = 'timestamp=2026-12-18T21:05:49.401Z level=ERROR message="stream error" error.error="AI_APICallError: connection reset"';
    const watch = drivers.opencode.watch!;
    expect(watch(transient)).toBeUndefined();
    expect(watch(transient + "\nlevel=ERROR service=llm stream error: Free usage limit reached.")?.kind).toBe("rate_limit");
    expect(watch("level=ERROR ModelNotFoundError: missing")?.kind).toBe("model_unavailable");
    for (const error of [{ status: 503 }, { data: { statusCode: 502 } }, { data: { isRetryable: true } }])
        expect(() => parseTurn("opencode", lines({ type: "error", error }))).toThrow(/^provider_temporary$/);
    expect(() => parseTurn("opencode", lines({ type: "error", error: { status: 401 } }))).toThrow(/^authentication$/);
    expect(() => parseTurn("opencode", lines({ type: "error", error: { status: 400 } }))).toThrow(/^process$/);
});

test("opencode keeps display names separate from IDs and ignores invalid labels and private metadata", () => {
    const slug = "opencode/deepseek-v4.1-flash-free";
    const name = "DeepSeek V4.1 Flash 1214 Free";
    expect(opencodeModels([
        slug, JSON.stringify({ name, limit: { context: 200000 }, headers: { key: "private" } }),
        "opencode/other", JSON.stringify({ name: " " }),
        "opencode/unnamed", JSON.stringify({ name: 7 }),
    ].join("\n"))).toEqual({
        models: [slug, "opencode/other", "opencode/unnamed"],
        names: { [slug]: name },
        windows: { [slug]: 200000 },
    });
});

test("opencode: text parts make the reply, steps add up the usage, a tool is refused", () => {
    const out = lines(
        { type: "step_start" },
        { type: "text", part: { text: JSON.stringify(envelope) } },
        { type: "step_finish", part: { tokens: { input: 10, output: 4, cache: { read: 6, write: 2 } } } },
    );
    const result = parseTurn("opencode", out);
    expect(result.text).toBe("Hi");
    expect(result.usage).toEqual({ prompt_tokens: 18, cached_tokens: 6, completion_tokens: 4 });
    expect(() => parseTurn("opencode", lines({ type: "tool_use", part: { tool: "bash" } }))).toThrow("native_action");
    expect(() => parseTurn("opencode", lines({ type: "error", error: { data: { message: "Free usage limit reached" } } }))).toThrow("rate_limit");
    expect(drivers.opencode.watch!("INFO ok\nlevel=ERROR service=llm stream error: 429 rate limit")?.kind).toBe("rate_limit");
    expect(drivers.opencode.watch!("level=INFO all fine")).toBeUndefined();
});

test("Pi: the last assistant message is the reply; a tool call or error never passes", () => {
    const message = (extra: object) => ({ type: "message_end", message: { role: "assistant", stopReason: "stop",
        content: [{ type: "text", text: JSON.stringify(envelope) }], usage: { input: 5, output: 3, cacheRead: 7, cacheWrite: 1 }, ...extra } });
    const result = parseTurn("pi", lines({ type: "message_end", message: { role: "user" } }, message({})));
    expect(result.tool_calls[0]!.name).toBe("read_memory");
    expect(result.usage).toEqual({ prompt_tokens: 13, cached_tokens: 7, completion_tokens: 3 });
    expect(() => parseTurn("pi", lines({ type: "tool_execution_start" }, message({})))).toThrow("native_action");
    expect(() => parseTurn("pi", lines(message({ content: [{ type: "toolCall", name: "bash" }] })))).toThrow("native_action");
    expect(() => parseTurn("pi", lines(message({ stopReason: "error", errorMessage: "401 unauthorized" })))).toThrow("authentication");
});

test("Qwen: the schema's answer is the reply, its budget abort is a native action", () => {
    const out = JSON.stringify([
        { type: "system" },
        { type: "assistant", message: { content: [{ type: "tool_use", name: "structured_output" }] } },
        { type: "result", subtype: "success", is_error: false, structured_output: envelope, usage: { input_tokens: 9, output_tokens: 2 } },
    ]);
    expect(parseTurn("qwen-code", out).text).toBe("Hi");
    expect(drivers["qwen-code"].complete!(out)).toBe(true);
    expect(drivers["qwen-code"].complete!(out.slice(0, -5))).toBe(false);
    const native = JSON.stringify([{ type: "assistant", message: { content: [{ type: "tool_use", name: "read_file" }] } },
        { type: "result", subtype: "success", structured_output: envelope }]);
    expect(() => parseTurn("qwen-code", native)).toThrow("native_action");
    expect(() => parseTurn("qwen-code", '{"type":"FatalBudgetExceededError","message":"Run aborted: tool-call budget of 0 exceeded"}')).toThrow("native_action");
});

test("MiniMax and Antigravity: only a successful result passes", () => {
    const mm = { schemaVersion: 1, type: "exec.result", status: "succeeded", output: JSON.stringify(envelope), usage: { inputTokens: 4, outputTokens: 2 } };
    expect(parseTurn("minimax-code", JSON.stringify(mm)).usage).toEqual({ prompt_tokens: 4, completion_tokens: 2 });
    expect(() => parseTurn("minimax-code", JSON.stringify({ ...mm, status: "timeout" }))).toThrow("timeout");
    expect(() => parseTurn("minimax-code", JSON.stringify({ ...mm, status: "limit_exceeded", error: "quota exceeded" }))).toThrow("rate_limit");
    const agy = { status: "SUCCESS", structured_output: envelope, usage: { input_tokens: 3, output_tokens: 1, cache_read_tokens: 2 } };
    expect(parseTurn("antigravity", JSON.stringify(agy)).usage).toEqual({ prompt_tokens: 3, cached_tokens: 2, completion_tokens: 1 });
    expect(() => parseTurn("antigravity", JSON.stringify({ status: "ERROR", error: "not signed in" }))).toThrow("authentication");
});

test("Copilot: the last assistant message is the reply; a tool, a tool request or an error never passes", async () => {
    const message = (extra: object = {}) => ({ type: "assistant.message", data: { messageId: "m", content: JSON.stringify(envelope), toolRequests: [], ...extra } });
    const out = lines({ type: "session.start", data: {} }, { type: "assistant.message_delta", data: { deltaContent: "{" } }, message(),
        { type: "result", exitCode: 0 });
    expect(parseTurn("copilot", out).tool_calls[0]!.name).toBe("read_memory");
    expect(() => parseTurn("copilot", lines({ type: "tool.execution_start", data: { toolName: "bash" } }, message()))).toThrow("native_action");
    expect(() => parseTurn("copilot", lines(message({ toolRequests: [{ name: "view" }] })))).toThrow("native_action");
    const error = (data: object) => lines({ type: "session.error", data: { message: "secret", ...data } }, { type: "result", exitCode: 1 });
    expect(() => parseTurn("copilot", error({ errorType: "rate_limit" }))).toThrow(/^rate_limit$/);
    expect(() => parseTurn("copilot", error({ errorType: "query", message: "The provider rejected the prompt as too long" }))).toThrow("context_overflow");
    expect(() => parseTurn("copilot", error({ errorType: "authentication" }))).toThrow("authentication");
    expect(drivers.copilot.watch!("Error: No authentication information found.")?.kind).toBe("authentication");
    // The model is sent no tools: a bare --available-tools would mean every tool.
    const plan = await drivers.copilot.turn({ model: "m", prompt: "p", cwd: "/tmp", account: { dir: "/tmp/none", env: {} } });
    expect(plan.argv).toContain("--available-tools=cobble_none");
    expect(plan.argv).not.toContain("--available-tools");
});

test("Antigravity passes exactly 120 KiB unchanged and rejects one extra byte", async () => {
    const dir = await mkdtemp("/tmp/cobble-agy-test-");
    try {
        const account = { dir, env: { HOME: dir } };
        const prompt = "é".repeat(60 * 1024);
        const params = { model: "m", prompt, cwd: dir, account };
        const plan = await drivers.antigravity.turn(params);
        expect(plan.argv[plan.argv.indexOf("-p") + 1]).toBe(prompt);
        await expect(drivers.antigravity.turn({ ...params, prompt: prompt + "!" })).rejects.toMatchObject({
            kind: "prompt_too_large", prompt_bytes: 122881,
        });
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});

test("model lists keep only valid ids and the windows the CLI states", () => {
    const oc = opencodeModels('github-copilot/gpt-6\n{"limit":{"context":400000}}\ngithub-copilot/bad id\nopencode/free-1\n{"limit":{}}\n');
    expect(oc).toEqual({ models: ["github-copilot/gpt-6", "opencode/free-1"], windows: { "github-copilot/gpt-6": 400000 }, names: {} });
    const pi = piModels(JSON.stringify({ type: "response", command: "get_available_models", success: true, data: { models: [
        { id: "gpt-6", provider: "openai-codex", contextWindow: 272000 }, { id: "other", provider: "xai" }] } }) + "\n", "openai-codex");
    expect(pi).toEqual({ models: ["openai-codex/gpt-6"], windows: { "openai-codex/gpt-6": 272000 } });
    expect(antigravityModels("Models:\n  gemini-4-pro   (default)\n  - gemini-4-flash\n").models).toEqual(["gemini-4-pro", "gemini-4-flash"]);
    expect(() => opencodeModels("nothing")).toThrow();
    const help = '  `logLevel`: ...\n\n  `model`: AI model to use for Copilot CLI.\n    - "claude-sonnet-5.5"\n    - "gpt-6.2-sol"\n    - "bad id"\n\n  `contextTier`: x';
    expect(copilotModels(help)).toEqual(["claude-sonnet-5.5", "gpt-6.2-sol"]);
    expect(() => copilotModels("no models")).toThrow();
});

test("menus are answered by moving to the matching option, never by typing", () => {
    const menu = "◆  Select GitHub deployment type\n│  ● GitHub.com (Public)\n│  ○ GitHub Enterprise\n└";
    expect(menuKeys(menu, /GitHub\.com/)).toBe("\r");
    expect(menuKeys(menu, /Enterprise/)).toBe("\x1b[B\r");
    expect(menuKeys(menu, /Nope/)).toBeUndefined();
    // A described option's description doesn't end the menu.
    expect(menuKeys("◆  Pick\n│  ○ First\n│    what it does\n│  ● Second\n", /First/)).toBe("\x1b[A\r");
});

test("Qwen's sign-in types /auth, enters it, then takes the subscription", () => {
    const drive = drivers["qwen-code"].drive!;
    const sent = new Set<string>();
    const step = (screen: string) => { const next = drive(screen, sent); if (next) sent.add(next.step); return next?.step; };
    expect(step("> Type your message or @path/to/file")).toBe("auth");
    expect(step("> /auth")).toBe("auth-enter");
    expect(step("Connect a Provider\n│ › Qwen Account with Subscription New │")).toBe("subscription");
    expect(step("Connect a Provider\n│ › Qwen Account with Subscription New │")).toBeUndefined();
    expect(drivers["qwen-code"].loginFailed!("│ Qwen OAuth Authentication Error │\n│ The network request failed │")).toBe(true);
    expect(drivers["qwen-code"].loginFailed!("│ Waiting for sign-in… │")).toBe(false);
    // A first launch opens the menu by itself.
    expect(drive("Connect a Provider\n│ › Qwen Account with Subscription New │", new Set())?.step).toBe("subscription");
});

test("Copilot discovers Fusion separately and sends the selected tier on every turn", async () => {
    const help = '  `model`: choices\n    - "fixed"\n\n  `fusionTier`: "standard", "high", or "max"';
    expect(copilotModels(help)).toEqual(["fusion-standard", "fusion-high", "fusion-max", "fixed"]);
    for (const tier of ["standard", "high", "max", null]) {
        const model = tier ? "fusion-" + tier : "fixed";
        const { argv } = await drivers.copilot.turn({ model, prompt: "p", cwd: "/tmp", account: { dir: undefined, env: {} } });
        expect(argv.slice(argv.indexOf("--model"), argv.indexOf("--usage-output-file")))
            .toEqual(tier ? ["--model", "fusion", "--fusion-tier", tier] : ["--model", "fixed"]);
        expect(argv).toContain("--available-tools=cobble_none");
    }
    expect(drivers.copilot.watch!("Session was not created with authentication info or custom provider")?.kind)
        .toBe("authentication");
});
