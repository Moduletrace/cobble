import { mkdir } from "node:fs/promises";
import { model as modelSchema } from "../../packages/cli-provider-protocol";
import { CliFailure, failure, schema } from "../response";
import { output, succeeds, TurnRules } from "./shared";
import type { Account, Driver } from "./types";

/**
 * agy can't remove its tools, so every action it has is denied (deny wins
 * over ask and allow in every mode). Unverified with a signed-in account.
 */
const Lockdown = JSON.stringify({
    toolPermission: "request-review",
    permissions: {
        deny: ["command(*)", "read_file(*)", "write_file(*)", "read_url(*)", "execute_url(*)",
            "download_url(*)", "unsandboxed(*)", "mcp(*)"],
    },
});

/** Linux refuses one argv entry over 128 KiB, and agy takes the prompt only as an argument. */
const MaxPromptBytes = 120 * 1024;

/** `agy models`: one model per line, its id the first word. */
export function antigravityModels(text: string) {
    const models: string[] = [];
    for (const line of text.split(/\r?\n/)) {
        const id = line.trim().replace(/^[-*•]\s*/, "").split(/\s+/)[0] ?? "";
        if (/^[a-z][a-z0-9.-]*\d[a-z0-9.-]*$/i.test(id) && modelSchema.safeParse(id).success) models.push(id);
    }
    if (!models.length) throw new Error("Empty agy catalog");
    return { models: [...new Set(models)], windows: {} };
}

async function lockSettings(account: Account) {
    const dir = `${account.env.HOME}/.gemini/antigravity-cli`;
    await mkdir(dir, { recursive: true, mode: 0o700 });
    await Bun.write(`${dir}/settings.json`, Lockdown);
}

export const antigravity: Driver = {
    provider: "antigravity",
    title: "Antigravity",
    binary: "agy",
    // agy keeps its sign-in and settings under ~/.gemini: each account is a HOME of its own.
    env: (dir) => (dir ? { HOME: dir } : {}),
    status: (account) => succeeds(["agy", "login", "--status"], account),
    modelsEnv: "ANTIGRAVITY_MODELS",
    defaultModels: () => [],
    async discover(account) {
        return antigravityModels(await output(["agy", "models"], account, 30000));
    },
    curated: () => false,
    async turn({ model, prompt, account }) {
        const full = `${TurnRules}\n${prompt}`;
        if (Buffer.byteLength(full) > MaxPromptBytes) throw new CliFailure("invalid_request");
        await lockSettings(account);
        return {
            argv: ["agy", "--output-format", "json", "--json-schema", schema, "--model", model,
                "--settings", Lockdown, "--sandbox", "--mode", "plan", "--disable-slash-commands", "-p", full],
        };
    },
    parse(stdout) {
        const result = JSON.parse(stdout.trim().split(/\r?\n/).at(-1) ?? "");
        if (result.status !== "SUCCESS") throw failure(String(result.error ?? ""));
        const u = result.usage;
        return {
            payload: result.structured_output ?? JSON.parse(String(result.response)),
            usage: u && { prompt_tokens: u.input_tokens, cached_tokens: u.cache_read_tokens, completion_tokens: u.output_tokens },
        };
    },
    login: () => ({ argv: ["agy", "login", "--no-browser"] }),
    async logout(account) {
        await succeeds(["agy", "logout"], account, 30000);
    },
};
