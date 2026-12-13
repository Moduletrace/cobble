import { z } from "zod";

export const version = 1;
export const kind = z.enum(["claude-code", "codex"]);
export type Provider = z.infer<typeof kind>;
export const testedVersions: Record<Provider, string> = { "claude-code": "2.1.346", codex: "0.177.3" };
/**
 * A model id as the CLI takes it. `[1m]` is the one suffix allowed: Claude
 * Code's 1M-context variants (`claude-sonnet-5-5[1m]`). It goes to the CLI
 * as one argv entry, never through a shell.
 */
export const model = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}(\[1m\])?$/);
/**
 * One CLI account: the folder its sign-in lives in, named by the app when
 * the account first signs in. Left out, a call uses the default login.
 */
export const account = z.string().regex(/^[a-f0-9]{32}$/);
export const socketPath = "/run/cobble-cli/service.sock";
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
export const result = z.object({
    request_id: z.uuid(), text: z.string().nullable(), tool_calls: z.array(call),
    usage: z.object({ prompt_tokens: count, cached_tokens: count, completion_tokens: count }).optional(),
    duration_ms: z.number(), queue_ms: z.number(), retries: z.int().min(0).max(1),
});
export const status = z.object({
    version: z.literal(version), provider: kind, installed: z.boolean(), authenticated: z.boolean(),
    cli_version: z.string(), models: z.array(model),
    windows: z.record(model, z.int().positive()).optional(),
});
export const errors = {
    authentication: "Sign in to the CLI in the companion container.",
    rate_limit: "The CLI account has reached its usage limit. Try again after it resets.",
    invalid_output: "The CLI returned an invalid structured reply.",
    context_overflow: "The conversation is too long for this CLI model's context window. Start a new session, or work in smaller pieces.",
    native_action: "The CLI attempted a native action. Check its version and configuration.",
    process: "The CLI process failed. Check its installation and selected model.",
    timeout: "The CLI generation timed out.",
    cancelled: "CLI generation stopped.",
    output_limit: "The CLI exceeded the response size limit.",
    incompatible: "CLI version mismatch. Install the matching companion image.",
    unavailable: "CLI sign-in is unavailable on this installation.",
    disabled: "This CLI provider is disabled.",
    busy: "The CLI queue is full.",
    invalid_request: "The CLI requires a valid text-only request within the input size limit.",
};
