import { z } from "zod";

export const version = 1;
export const kind = z.enum(["claude-code", "codex", "opencode", "pi", "qwen-code", "minimax-code", "antigravity", "copilot"]);
export type Provider = z.infer<typeof kind>;
/** The CLI version the companion image installs, and the only one it drives. */
export const testedVersions: Record<Provider, string> = {
    "claude-code": "2.1.346", codex: "0.177.3", opencode: "1.19.6", pi: "1.10.0",
    "qwen-code": "0.29.10", "minimax-code": "0.8.8", antigravity: "1.5.30", copilot: "1.0.125",
};
/**
 * A model id as the CLI takes it. `[1m]` is the one suffix allowed: Claude
 * Code's 1M-context variants (`claude-sonnet-5-5[1m]`). A `/` separates the
 * service from the model for CLIs that reach several (`github-copilot/gpt-6`).
 * It goes to the CLI as one argv entry, never through a shell.
 */
export const model = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}(\/[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127})?(\[1m\])?$/);
/**
 * The service a CLI that reaches several signs in to (Pi's `openai-codex`,
 * opencode's `github-copilot`, MiniMax's region). Each driver lists the
 * ones it accepts; a CLI with one service takes none.
 */
export const service = z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/);
/** Each CLI's services, the first the default. The companion and the sign-in screen read this one list. */
export const services: Partial<Record<Provider, readonly string[]>> = {
    opencode: ["opencode", "github-copilot", "openai"],
    // Anthropic's subscription is left out: its terms keep a Claude plan to Claude Code.
    pi: ["openai-codex", "github-copilot", "google-ai-ultra"],
    "minimax-code": ["global", "cn"],
};
/**
 * One CLI account: the folder its sign-in lives in, named by the app when
 * the account first signs in. Left out, a call uses the default login.
 */
export const account = z.string().regex(/^[a-f0-9]{32}$/);
export const socketPath = "/run/cobble-cli/service.sock";
// agy -p takes one argument. Stay below Linux's 128 KiB per-argument limit.
export const antigravityPromptBytes = 120 * 1024;
export const maxBytes = 8 * 1024 * 1024;
/**
 * Claude Code reports no window per model. A Claude slug the companion's
 * catalog (`cli-providers/claude-catalog.ts`) doesn't size runs at this,
 * so a run never assumes the 1,000,000 guess.
 */
export const claudeContextWindow = 200_000;
const call = z.object({ id: z.string(), name: z.string(), arguments: z.string() });
const message = z.discriminatedUnion("role", [
    z.object({ role: z.literal("system"), content: z.string() }),
    z.object({ role: z.literal("user"), content: z.union([z.string(), z.array(z.object({ type: z.literal("text"), text: z.string() }))]) }),
    z.object({ role: z.literal("assistant"), content: z.string().nullable(), tool_calls: z.array(call).optional() }),
    z.object({ role: z.literal("tool"), content: z.string(), tool_call_id: z.string() }),
]);
export const generation = z.strictObject({
    request_id: z.uuid(), provider: kind, account: account.optional(), model, messages: z.array(message).min(1),
    tools: z.array(z.object({ name: z.string(), description: z.string(), parameters: z.record(z.string(), z.unknown()) })),
    timeout_ms: z.int().positive().max(600000),
});
const count = z.int().nonnegative().optional();
export const warmRequest = generation.pick({ provider: true, account: true, model: true });
export const result = z.object({
    request_id: z.uuid(), text: z.string().nullable(), tool_calls: z.array(call),
    usage: z.object({ prompt_tokens: count, cached_tokens: count, completion_tokens: count }).optional(),
    duration_ms: z.number(), queue_ms: z.number(), retries: z.int().min(0).max(1),
});
export const status = z.object({
    version: z.literal(version), provider: kind, installed: z.boolean(), authenticated: z.boolean(),
    cli_version: z.string(), models: z.array(model),
    windows: z.record(model, z.int().positive()).optional(),
    names: z.record(model, z.string().min(1).max(256)).optional(),
});
export const errors = {
    authentication: "Sign in to the CLI in the companion container.",
    rate_limit: "The CLI account has reached its usage limit. Try again after it resets.",
    provider_temporary: "The CLI reported a temporary provider error. Try again later or choose another model.",
    invalid_output: "The CLI returned an invalid structured reply.",
    context_overflow: "The conversation is too long for this CLI model's context window. Start a new session, or work in smaller pieces.",
    native_action: "The CLI attempted a native action. Check its version and configuration.",
    startup: "The companion could not start the CLI or read its version. Check the companion image and available resources.",
    discovery: "The CLI returned no model catalog. Check the service connection and refresh models.",
    model_unavailable: "The selected model is unavailable for this CLI account. Refresh models and choose an available model.",
    process: "The CLI exited before returning a reply. Check the companion and selected model.",
    timeout: "The CLI generation timed out.",
    cancelled: "CLI generation stopped.",
    output_limit: "The CLI exceeded the response size limit.",
    incompatible: "CLI version mismatch. Install the matching companion image.",
    unavailable: "CLI sign-in is unavailable on this installation.",
    disabled: "This CLI provider is disabled.",
    busy: "The CLI queue is full.",
    prompt_too_large: "The prompt exceeds Antigravity's command-line limit.",
    invalid_request: "The CLI requires a valid text-only request.",
};
