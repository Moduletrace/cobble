import { readChallenge } from "./login";
import { loginRequest, validLink } from "../packages/cli-provider-protocol/login";
import { codexCatalog } from "./catalog";
import { test, expect } from "bun:test";
import { enqueue } from "./queue";
import { handle } from "./server";
import { failure } from "./response";
import { SaveHarnessProviderRequestSchema } from "@/src/schemas/harness-schema";
import { generation } from "@/packages/cli-provider-protocol";

test("CLI settings reject HTTP addresses, credentials and unsupported generation settings", () => {
    for (const kind of ["codex", "claude-code"]) {
        const input = { kind, enabled: true };
        expect(SaveHarnessProviderRequestSchema.safeParse(input).success).toBe(true);
        for (const extra of [{ api_key: "secret" }, { base_url: "http://localhost" }, { parameters: ["temperature"] }])
            expect(SaveHarnessProviderRequestSchema.safeParse({ ...input, ...extra }).success).toBe(false);
    }
});

test("strict generation input accepts only text transcripts and no runtime overrides", async () => {
    const input = { provider: "codex", model: "test", messages: [{ role: "user", content: "Hi" }],
        tools: [], request_id: crypto.randomUUID(), timeout_ms: 1000 };
    expect(generation.safeParse(input).success).toBe(true);
    for (const extra of [{ model: "--help" }, { env: {} }, { flags: [] }, { cwd: "/" }, { timeout_ms: -1 },
        { messages: [{ role: "user", content: [{ type: "image", url: "file:///test" }] }] }]) {
        const response = await handle(new Request("http://localhost/v1/generate", {
            method: "POST", body: JSON.stringify({ ...input, ...extra }),
        }));
        expect(response.status).toBe(400);
    }
});

test("a cancelled waiter releases its slot while providers work independently", async () => {
    const gate = Promise.withResolvers<void>();
    const controller = new AbortController();
    const signal = new AbortController().signal;
    const ran: string[] = [];
    const first = enqueue("codex", signal, async () => { ran.push("first"); await gate.promise; });
    const waiting = enqueue("codex", controller.signal, async () => ran.push("cancelled"));
    const last = enqueue("codex", signal, async () => ran.push("last"));
    await enqueue("claude-code", signal, async () => ran.push("parallel"));
    controller.abort(new Error("stop"));
    await expect(waiting).rejects.toThrow("stop");
    expect(ran).toEqual(["first", "parallel"]);
    gate.resolve();
    await Promise.all([first, last]);
    expect(ran).toEqual(["first", "parallel", "last"]);
});

test("Codex discovery only returns visible slugs and known context sizes", () => {
    const result = codexCatalog({ models: [
        { slug: "model-a", visibility: "list", context_window: 128000, instructions: "private" },
        { slug: "hidden", visibility: "hide" },
        { slug: "--invalid", visibility: "list" },
    ] });
    expect(result.models).toEqual(["model-a"]);
    expect(result.windows["model-a"]).toBe(128000);
    expect(JSON.stringify(result)).not.toContain("private");
    expect(() => codexCatalog({ models: [] })).toThrow();
});


test("login only surfaces the provider's expected URL and temporary device code", () => {
    const link = "https://auth.openai.com/codex/device";
    const claude = "https://claude.ai/oauth/authorize?example";
    expect(readChallenge("codex", "diagnostic\\n" + link + "\n  ABCD-12345\nprivate")).toEqual({
        state: "waiting", link, deviceCode: "ABCD-12345",
    });
    expect(readChallenge("claude-code", "Visit:\n" + claude + "\nPaste code here if prompted > ")).toEqual({
        state: "waiting", link: claude, paste: true,
    });
    expect(readChallenge("claude-code", claude)).toBeUndefined();
    expect(validLink("claude-code", "https://claude.ai.example.org/oauth/authorize?test")).toBe(false);
    expect(validLink("codex", "https://auth.openai.com@evil.example/codex/device")).toBe(false);
    expect(validLink("codex", claude)).toBe(false);
    expect(readChallenge("codex", link + "\n")).toBeUndefined();
});

test("a confirmation is one line of printable text, never a command or flags", () => {
    const input = { action: "confirm", id: "a".repeat(32), provider: "claude-code", code: "one#two" };
    expect(loginRequest.safeParse(input).success).toBe(true);
    // agy takes the whole callback address it was sent back to.
    expect(loginRequest.safeParse({ ...input, provider: "antigravity", code: "https://antigravity.google/oauth-callback?code=4/0Ab&state=x" }).success).toBe(true);
    for (const extra of [{ code: "first\nsecond" }, { code: "has space" }, { flags: ["--help"] }])
        expect(loginRequest.safeParse({ ...input, ...extra }).success).toBe(false);
});

test("a prompt over the model's window is reported as an overflow, not a process failure", () => {
    for (const message of ["Prompt is too long", "API Error: 400 prompt is too long: 213000 tokens > 200000 maximum",
        "context_length_exceeded", "This model's maximum context length is 400000 tokens"])
        expect(failure(message).kind).toBe("context_overflow");
    expect(failure("usage limit reached").kind).toBe("rate_limit");
    expect(failure("segfault").kind).toBe("process");
});

test("Claude's catalog sizes each model, keeps the aliases and admits only the [1m] suffix", async () => {
    const { ClaudeCatalog, claudeDefaultModels, claudeWindow } = await import("./claude-catalog");
    const { model, claudeContextWindow } = await import("../packages/cli-provider-protocol");
    const { command } = await import("./turn");
    expect(claudeDefaultModels()).toContain("claude-opus-5-5");
    for (const alias of ["sonnet", "opus", "haiku"]) expect(claudeDefaultModels()).toContain(alias);
    expect(claudeWindow("claude-sonnet-5-5[1m]")).toBe(1_000_000);
    expect(claudeWindow("claude-sonnet-4-6")).toBe(claudeContextWindow);
    expect(claudeWindow("claude-unlisted-9")).toBe(claudeContextWindow);
    for (const { slug } of ClaudeCatalog) {
        expect(model.safeParse(slug).success).toBe(true);
        expect(await command("claude-code", slug)).toContain(slug);
    }
    for (const bad of ["sonnet[2m]", "sonnet[1m][1m]", "[1m]", "sonnet [1m]", "--model"])
        expect(model.safeParse(bad).success).toBe(false);
    await expect(command("claude-code", "sonnet[x]")).rejects.toThrow();
});

test("each account signs in to a folder of its own, and the default login stays the CLI's own", async () => {
    const { accountDir, accountEnv, accountKey } = await import("./accounts");
    const account = "c".repeat(32);
    const home = (cli: string) => `${process.env.HOME}/accounts/${cli}/${account}`;
    expect(accountEnv("claude-code", account)).toMatchObject({ CLAUDE_CONFIG_DIR: home("claude-code") });
    expect(accountEnv("codex", account)).toMatchObject({ CODEX_HOME: home("codex") });
    expect(accountEnv("pi", account)).toMatchObject({ PI_CODING_AGENT_DIR: home("pi") });
    expect(accountEnv("minimax-code", account)).toMatchObject({ MINIMAX_DATA_DIR: home("minimax-code") });
    expect(accountEnv("copilot", account)).toMatchObject({ COPILOT_HOME: home("copilot"), COPILOT_AUTO_UPDATE: "false" });
    expect(accountEnv("opencode", account)).toMatchObject({ XDG_DATA_HOME: home("opencode") + "/data" });
    // Qwen and agy keep everything in HOME: theirs is the account's folder, never the companion's.
    expect(accountEnv("qwen-code", account).HOME).toBe(home("qwen-code"));
    expect(accountEnv("antigravity", account).HOME).toBe(home("antigravity"));
    // Nothing of the companion's own environment beyond PATH and HOME: a key the
    // companion also has (CI sets XDG_*) must carry the driver's value, not its own.
    for (const cli of ["claude-code", "codex", "opencode", "pi", "qwen-code", "minimax-code", "antigravity", "copilot"] as const)
        expect(Object.entries(accountEnv(cli, account)).every(([key, value]) => ["PATH", "HOME"].includes(key) || !(key in process.env) || value !== process.env[key])).toBe(true);
    expect(accountDir("codex")).toBeUndefined();
    expect(accountKey("codex", account)).not.toBe(accountKey("codex"));
    for (const bad of ["../escape", "C".repeat(32), "c".repeat(31), "c".repeat(32) + "/x"])
        expect(() => accountDir("codex", bad)).toThrow();
    const response = await handle(new Request("http://localhost/v1/providers/codex/models?account=../x"));
    expect(response.status).toBe(400);
});
