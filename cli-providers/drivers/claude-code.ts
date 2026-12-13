import { z } from "zod";
import { claudeSchema, CliFailure, failure } from "../response";
import { claudeDefaultModels, claudeWindow } from "../claude-catalog";
import { succeeds } from "./shared";
import type { Driver } from "./types";

const count = z.int().nonnegative().optional();
const tokens = z.object({ input_tokens: count, output_tokens: count, cache_creation_input_tokens: count, cache_read_input_tokens: count });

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
            argv: [
                "claude", "-p", "--safe-mode", "--restricted", "--no-session-persistence",
                "--strict-mcp-config", "--tools", "", "--permission-mode", "dontAsk",
                "--model", model, "--output-format", "json", "--json-schema", claudeSchema,
            ],
            stdin: prompt,
        };
    },
    parse(stdout) {
        const result = JSON.parse(stdout);
        if (result.is_error) throw failure(String(result.result));
        if (result.type !== "result" || result.subtype !== "success") throw new CliFailure("invalid_output");
        const u = result.usage == null ? undefined : tokens.parse(result.usage);
        return {
            payload: result.structured_output,
            // Claude splits uncached input, cache writes and reads; Cobble counts the prompt whole.
            usage: u && {
                prompt_tokens: u.input_tokens === undefined ? undefined
                    : u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
                cached_tokens: u.cache_read_input_tokens,
                completion_tokens: u.output_tokens,
            },
        };
    },
    login: () => ({ argv: ["claude", "auth", "login"] }),
    async logout(account) {
        await succeeds(["claude", "auth", "logout"], account, 30000);
    },
};
