import { z } from "zod";
import type { HarnessChatResult } from "@/src/harness/types";
import type { Provider } from "../packages/cli-provider-protocol";
import type { Parsed } from "./drivers/types";

export type { Provider };

const envelope = z.strictObject({
    text: z.string().nullable(),
    tool_calls: z.array(z.strictObject({ name: z.string().min(1), arguments: z.string() })),
});
export const schema = JSON.stringify(z.toJSONSchema(envelope));
// Claude Code 2.1.346 rejects the default 2020-12 dialect.
export const claudeSchema = JSON.stringify(z.toJSONSchema(envelope, { target: "draft-7" }));

export class CliFailure extends Error {
    constructor(readonly kind: "authentication" | "opencode_free_restricted" | "rate_limit" | "invalid_output" | "context_overflow" | "native_action" |
        "startup" | "model_unavailable" | "process" | "timeout" | "cancelled" | "output_limit" | "busy" | "incompatible" | "invalid_request" | "prompt_too_large",
        readonly prompt_bytes?: number) {
        super(kind);
    }
}

// Never echo CLI diagnostics. They can contain credentials or the entire input.
export function failure(message: string) {
    // The gateway uses the same opening words for ordinary usage limits.
    if (/free usage limit reached\.\s+free models work in opencode\b/i.test(message))
        return new CliFailure("opencode_free_restricted");
    if (/not logged in|not signed in|please (log|sign) in|sign in required|authentication required|unauthorized|authentication failed|invalid api key|token expired|\b401\b/i.test(message))
        return new CliFailure("authentication");
    if (/prompt is too long|context.length.exceeded|maximum context length|exceeds? the (model's )?context window|input is too long/i.test(message))
        return new CliFailure("context_overflow");
    if (/rate.limit|usage.limit|quota exceeded|free usage limit|resource.exhausted|\b429\b/i.test(message))
        return new CliFailure("rate_limit");
    if (/ModelNotFoundError|model.{0,80}(not found|does not exist|not available|unavailable)|unknown model/i.test(message))
        return new CliFailure("model_unavailable");
    return new CliFailure("process");
}

/**
 * The reply as one JSON object, from text a model wrote without a schema
 * to hold it to: the object alone, or fenced, or with words around it.
 */
export function envelopeText(text: string): unknown {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1];
    for (const candidate of [text.trim(), fenced?.trim()]) {
        if (!candidate) continue;
        try { return JSON.parse(candidate); } catch { /* Try the next reading. */ }
    }
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(text.slice(start, end + 1));
    throw new CliFailure("invalid_output");
}

/** Checks a driver's reading against the envelope and gives each call an id. */
export function finish(parsed: Parsed): HarnessChatResult {
    try {
        const payload = parsed.payload !== undefined ? parsed.payload : envelopeText(parsed.text ?? "");
        const { text, tool_calls } = envelope.parse(payload);
        if (!text?.trim() && !tool_calls.length) throw new CliFailure("invalid_output");
        return {
            text,
            // Leave argument validation and unknown tools to runToolCall.
            tool_calls: tool_calls.map(call => ({ ...call, id: "call_" + crypto.randomUUID().replaceAll("-", "") })),
            usage: parsed.usage,
        };
    } catch (error) {
        if (error instanceof CliFailure) throw error;
        throw new CliFailure("invalid_output");
    }
}

export function parseWith(parse: (stdout: string) => Parsed, stdout: string): HarnessChatResult {
    try {
        return finish(parse(stdout));
    } catch (error) {
        if (error instanceof CliFailure) throw error;
        throw new CliFailure("invalid_output");
    }
}
