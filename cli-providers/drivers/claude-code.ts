import { z } from "zod";
import { claudeSchema, CliFailure, failure } from "../response";
import { claudeDefaultModels, claudeWindow } from "../claude-catalog";
import { jsonLines, succeeds } from "./shared";
import type { Driver } from "./types";

const count = z.int().nonnegative().optional();
const tokens = z.object({ input_tokens: count, output_tokens: count, cache_creation_input_tokens: count, cache_read_input_tokens: count });

/** The tool Claude Code adds for `--json-schema`: the answer itself, not a call. */
const AnswerTool = "StructuredOutput";

// Claude splits uncached input, cache writes and reads; Cobble counts the prompt whole.
function usageOf(raw: unknown) {
    if (raw == null) return;
    const u = tokens.parse(raw);
    return {
        prompt_tokens: u.input_tokens === undefined ? undefined
            : u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
        cached_tokens: u.cache_read_input_tokens,
        completion_tokens: u.output_tokens,
    };
}

function blocks(event: Record<string, any>): any[] {
    return Array.isArray(event.message?.content) ? event.message.content : [];
}

/** A call the model made Claude Code's way, to a tool only Cobble has. */
function isNativeCall(block: any) {
    return block?.type === "tool_use" && block.name !== AnswerTool;
}

/**
 * The model, with `--tools ""`, still sometimes calls a Cobble tool it read
 * in the transcript as a native tool. Claude Code answers "No such tool
 * available" and the model then reports the tool as broken: a production run
 * told the user `computer_bash` was missing and stopped blocked, though
 * Cobble had it all along. That call is the turn: it becomes the turn's
 * tool_calls, and the CLI is stopped before its refusal reaches the model.
 */
function nativeTurn(events: Record<string, any>[]) {
    const first = events.find(event => event.type === "assistant" && blocks(event).some(isNativeCall));
    if (!first) return;
    // A message's blocks come as one event each, sharing the message id.
    const message = events.filter(event => event.type === "assistant" && event.message?.id === first.message.id);
    const parts = message.flatMap(blocks);
    const text = parts.filter(block => block?.type === "text").map(block => String(block.text ?? "")).join("").trim();
    return {
        payload: {
            text: text || null,
            tool_calls: parts.filter(isNativeCall).map(block => ({ name: String(block.name), arguments: JSON.stringify(block.input ?? {}) })),
        },
        usage: usageOf(message.at(-1)?.message?.usage),
    };
}

export const claudeCode: Driver = {
    provider: "claude-code",
    title: "Claude Code",
    binary: "claude",
    env: (dir) => (dir ? { CLAUDE_CONFIG_DIR: dir } : { CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR }),
    status: (account) => succeeds(["claude", "auth", "status"], account),
    modelsEnv: "CLAUDE_MODELS",
    defaultModels: () => claudeDefaultModels(),
    window: (model) => claudeWindow(model),
    curated: () => true,
    async turn({ model, prompt }) {
        return {
            // stream-json, so a native call is seen as it happens (the plain json result hides it).
            argv: [
                "claude", "-p", "--safe-mode", "--restricted", "--no-session-persistence",
                "--strict-mcp-config", "--tools", "", "--permission-mode", "dontAsk",
                "--model", model, "--output-format", "stream-json", "--verbose", "--json-schema", claudeSchema,
            ],
            stdin: prompt,
        };
    },
    // Done at the result, or once a native call's message is over (its tool_result follows it).
    complete(stdout) {
        let native = false;
        for (const event of jsonLines(stdout)) {
            if (event.type === "result") return true;
            if (event.type === "assistant" && blocks(event).some(isNativeCall)) native = true;
            if (native && event.type === "user") return true;
        }
        return false;
    },
    parse(stdout) {
        const events = jsonLines(stdout);
        const native = nativeTurn(events);
        if (native) return native;
        const result = events.findLast(event => event.type === "result");
        if (!result) throw new CliFailure("invalid_output");
        if (result.is_error) throw failure(String(result.result));
        if (result.subtype !== "success") throw new CliFailure("invalid_output");
        return { payload: result.structured_output, usage: usageOf(result.usage) };
    },
    login: () => ({ argv: ["claude", "auth", "login"] }),
    async logout(account) {
        await succeeds(["claude", "auth", "logout"], account, 30000);
    },
};
