import { z } from "zod";
import { CliFailure, failure, schema } from "../response";
import { discoverCodex } from "../catalog";
import { succeeds } from "./shared";
import type { Driver } from "./types";

const count = z.int().nonnegative().optional();
const tokens = z.object({ input_tokens: count, output_tokens: count, cached_input_tokens: count });

export const codex: Driver = {
    provider: "codex",
    title: "Codex",
    binary: "codex",
    env: (dir) => (dir ? { CODEX_HOME: dir } : { CODEX_HOME: process.env.CODEX_HOME }),
    status: (account) => succeeds(["codex", "login", "status"], account),
    modelsEnv: "CODEX_MODELS",
    defaultModels: () => ["gpt-5.6-luna"],
    discover: (account) => discoverCodex(account.env),
    curated: () => !!process.env.CODEX_MODELS,
    async turn({ model, prompt, cwd }) {
        await Bun.write(cwd + "/schema.json", schema);
        return {
            argv: [
                "codex", "exec", "--ephemeral", "--ignore-user-config", "--ignore-rules",
                "--skip-git-repo-check", "--sandbox", "read-only", "--disable", "shell_tool",
                "--disable", "unified_exec", "--disable", "plugins", "--disable", "multi_agent",
                "-c", 'web_search="disabled"', "--model", model, "--json", "--output-schema", "schema.json", "-",
            ],
            stdin: prompt,
        };
    },
    parse(stdout) {
        let final: string | undefined;
        let completed = false;
        let raw: unknown;
        for (const line of stdout.trim().split(/\r?\n/)) {
            const event = JSON.parse(line);
            if (completed) throw new CliFailure("invalid_output");
            if (event.type === "turn.failed" || event.type === "error")
                throw failure(event.error?.message ?? event.message ?? "");
            if (event.type === "turn.completed") {
                completed = true;
                raw = event.usage;
            } else if (event.type.startsWith("item.")) {
                if (!["agent_message", "reasoning"].includes(event.item.type)) throw new CliFailure("native_action");
                if (event.type === "item.completed" && event.item.type === "agent_message") final = event.item.text;
            }
        }
        if (!completed || !final) throw new CliFailure("invalid_output");
        const u = raw == null ? undefined : tokens.parse(raw);
        // Codex reports an inclusive input total.
        return {
            payload: JSON.parse(final),
            usage: u && { prompt_tokens: u.input_tokens, cached_tokens: u.cached_input_tokens, completion_tokens: u.output_tokens },
        };
    },
    login: () => ({ argv: ["codex", "login", "--device-auth"] }),
    async logout(account) {
        await succeeds(["codex", "logout"], account, 30000);
    },
};
