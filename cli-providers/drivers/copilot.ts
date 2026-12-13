import { writeFileSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import { copilotFusion } from "../../packages/cli-provider-protocol/copilot-fusion";
import { model as modelSchema } from "../../packages/cli-provider-protocol";
import { CliFailure, failure } from "../response";
import { JsonOnlyRule, jsonLines, output, TurnRules } from "./shared";
import type { Account, Driver } from "./types";

/**
 * Copilot reports no window before a call. Its models take at least this
 * much, so a run never assumes the 1,000,000 guess and overflows mid-thread.
 */
const CopilotContextWindow = 128_000;

/**
 * Nothing beyond the model: no instructions files, built-in MCP servers,
 * question form or downloads. `--available-tools` names a tool that doesn't
 * exist, so the model is sent an empty tool list (a bare flag reads as "all").
 */
const Bare = [
    "--available-tools=cobble_none", "--no-custom-instructions", "--disable-builtin-mcps", "--no-ask-user",
    "--no-auto-update", "--disallow-temp-dir", "--log-level", "none", "--output-format", "json",
];

/** The models `copilot help config` lists for the `model` setting: the CLI's own catalog, no network. */
export function copilotModels(help: string) {
    const lines = help.split(/\r?\n/);
    const start = lines.findIndex(line => /^\s*`model`:/.test(line));
    if (start < 0) throw new Error("Copilot catalog unavailable");
    const models: string[] = [];
    for (const line of lines.slice(start + 1)) {
        const match = line.match(/^\s*-\s+"([^"]+)"\s*$/);
        if (!match) break;
        if (modelSchema.safeParse(match[1]).success) models.push(match[1]!);
    }
    if (!models.length) throw new Error("Empty Copilot catalog");
    // Fusion is documented separately under fusionTier, outside the fixed model list.
    if (lines.some(line => /^\s*`fusionTier`:/.test(line))) {
        return [...new Set([...copilotFusion.map(option => option.slug), ...models])];
    }
    return models;
}

function home(account: Account) {
    return account.env.COPILOT_HOME ?? `${account.env.HOME}/.copilot`;
}

/** config.json starts with `//` lines the CLI writes above its JSON. */
async function readConfig(account: Account) {
    try {
        const text = await readFile(`${home(account)}/config.json`, "utf8");
        return JSON.parse(text.replace(/^\s*\/\/.*$/gm, ""));
    } catch { return undefined; }
}

function errorKind(data: Record<string, any>) {
    const type = String(data?.errorType ?? "");
    const message = String(data?.message ?? "");
    if (type === "authentication" || type === "authorization") return new CliFailure("authentication");
    if (type === "context_limit" || /too long|context (window|limit)/i.test(message)) return new CliFailure("context_overflow");
    if (type === "rate_limit" || type === "quota") return new CliFailure("rate_limit");
    return failure(message);
}

export const copilot: Driver = {
    provider: "copilot",
    title: "GitHub Copilot",
    binary: "copilot",
    // The image unpacks Copilot into its cache once (`cli-providers/Dockerfile`).
    env: (dir) => ({
        COPILOT_HOME: dir, COPILOT_CACHE_HOME: process.env.COBBLE_COPILOT_CACHE_HOME ?? "/opt/copilot-cache", COPILOT_AUTO_UPDATE: "false", COPILOT_DISABLE_LOGIN_SHELL_ENV: "1",
    }),
    async status(account) {
        // Only a finished sign-in records its user; the token sits beside it in plain text.
        const users = (await readConfig(account))?.loggedInUsers;
        return Array.isArray(users) && users.length > 0;
    },
    modelsEnv: "COPILOT_MODELS",
    defaultModels: () => ["gpt-5.6-luna"],
    window: () => CopilotContextWindow,
    async discover(account) {
        const models = copilotModels(await output(["copilot", "help", "config"], account));
        return { models, windows: Object.fromEntries(models.map(slug => [slug, CopilotContextWindow])) };
    },
    curated: () => false,
    async turn({ model, prompt }) {
        const fusion = copilotFusion.find(option => option.slug === model);
        const selection = fusion ? ["--model", "fusion", "--fusion-tier", fusion.tier] : ["--model", model];
        // Piped stdin is the prompt, so no argv size limit.
        return {
            argv: ["copilot", ...Bare, ...selection, "--usage-output-file", "usage.json"],
            stdin: `${JsonOnlyRule}\n${prompt}`,
        };
    },
    parse(stdout) {
        let last: Record<string, any> | undefined;
        for (const event of jsonLines(stdout)) {
            if (event.type === "tool.execution_start") throw new CliFailure("native_action");
            if (event.type === "session.error") throw errorKind(event.data ?? {});
            if (event.type === "assistant.message") {
                if (Array.isArray(event.data?.toolRequests) && event.data.toolRequests.length) throw new CliFailure("native_action");
                last = event.data;
            }
        }
        if (!last) throw new CliFailure("invalid_output");
        return { text: String(last.content ?? "") };
    },
    // An account with no sign-in says so on stderr only, before any event.
    watch: (stderr) => (/No authentication information found|Session was not created with authentication info/i.test(stderr) ? new CliFailure("authentication") : undefined),
    async usage(cwd) {
        try {
            const metrics = (await Bun.file(`${cwd}/usage.json`).json())?.modelMetrics ?? {};
            let input = 0, cached = 0, outputTokens = 0;
            for (const entry of Object.values<any>(metrics)) {
                // inputTokens already counts the cache reads and writes.
                input += entry?.usage?.inputTokens ?? 0;
                cached += entry?.usage?.cacheReadTokens ?? 0;
                outputTokens += entry?.usage?.outputTokens ?? 0;
            }
            return { prompt_tokens: input, cached_tokens: cached, completion_tokens: outputTokens };
        } catch { return; }
    },
    login(account) {
        // No keyring in the container: without this the token is never saved.
        writeFileSync(`${home(account)}/settings.json`, JSON.stringify({ storeTokenPlaintext: true, autoUpdate: false }));
        return { argv: ["copilot", "login", "--device-code"] };
    },
    async logout(account) {
        // The account's folder holds one sign-in: its config is the whole of it.
        await rm(`${home(account)}/config.json`, { force: true });
    },
};
