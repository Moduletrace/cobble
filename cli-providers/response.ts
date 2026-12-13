import { z } from "zod";
import type { HarnessChatResult, HarnessUsage } from "@/src/harness/types";

export type Provider = "claude-code" | "codex";

const envelope = z.strictObject({
    text: z.string().nullable(),
    tool_calls: z.array(z.strictObject({ name: z.string().min(1), arguments: z.string() })),
});
export const schema = JSON.stringify(z.toJSONSchema(envelope));
// Claude Code 2.1.346 rejects the default 2020-12 dialect.
export const claudeSchema = JSON.stringify(z.toJSONSchema(envelope, { target: "draft-7" }));

export class CliFailure extends Error {
    constructor(readonly kind: "authentication" | "rate_limit" | "invalid_output" | "context_overflow" | "native_action" |
        "process" | "timeout" | "cancelled" | "output_limit" | "busy" | "incompatible") {
        super(kind);
    }
}

// Never echo CLI diagnostics. They can contain credentials or the entire input.
export function failure(message: string) {
    if (/not logged in|please log in|unauthorized|authentication failed|invalid api key|token expired|\b401\b/i.test(message))
        return new CliFailure("authentication");
    if (/prompt is too long|context.length.exceeded|maximum context length|exceeds? the (model's )?context window|input is too long/i.test(message))
        return new CliFailure("context_overflow");
    if (/rate.limit|usage.limit|quota exceeded|\b429\b/i.test(message))
        return new CliFailure("rate_limit");
    return new CliFailure("process");
}

const count = z.int().nonnegative().optional();
const tokens = z.object({
    input_tokens: count, output_tokens: count, cached_input_tokens: count,
    cache_creation_input_tokens: count, cache_read_input_tokens: count,
});

function usage(provider: Provider, raw: unknown): HarnessUsage | undefined {
    if (raw == null) return;
    const u = tokens.parse(raw);
    const claude = provider === "claude-code";
    // Claude splits uncached, cache writes and reads. Codex reports an inclusive total.
    return {
        prompt_tokens: claude && u.input_tokens !== undefined
            ? u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0)
            : u.input_tokens,
        cached_tokens: claude ? u.cache_read_input_tokens : u.cached_input_tokens,
        completion_tokens: u.output_tokens,
    };
}

export function parseTurn(provider: Provider, stdout: string): HarnessChatResult {
    try {
        let payload: unknown;
        let rawUsage: unknown;
        if (provider === "claude-code") {
            const result = JSON.parse(stdout);
            if (result.is_error) throw failure(String(result.result));
            if (result.type !== "result" || result.subtype !== "success") throw new CliFailure("invalid_output");
            payload = result.structured_output;
            rawUsage = result.usage;
        } else {
            let final: string | undefined;
            let completed = false;
            for (const line of stdout.trim().split(/\r?\n/)) {
                const event = JSON.parse(line);
                if (completed) throw new CliFailure("invalid_output");
                if (event.type === "turn.failed" || event.type === "error")
                    throw failure(event.error?.message ?? event.message ?? "");
                if (event.type === "turn.completed") {
                    completed = true;
                    rawUsage = event.usage;
                } else if (event.type.startsWith("item.")) {
                    if (!["agent_message", "reasoning"].includes(event.item.type))
                        throw new CliFailure("native_action");
                    if (event.type === "item.completed" && event.item.type === "agent_message")
                        final = event.item.text;
                }
            }
            if (!completed || !final) throw new CliFailure("invalid_output");
            payload = JSON.parse(final);
        }
        const { text, tool_calls } = envelope.parse(payload);
        if (!text?.trim() && !tool_calls.length) throw new CliFailure("invalid_output");
        return {
            text,
            // Leave argument validation and unknown tools to runToolCall.
            tool_calls: tool_calls.map(call => ({ ...call, id: "call_" + crypto.randomUUID().replaceAll("-", "") })),
            usage: usage(provider, rawUsage),
        };
    } catch (error) {
        if (error instanceof CliFailure) throw error;
        throw new CliFailure("invalid_output");
    }
}
