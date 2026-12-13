import { services as protocolServices } from "../../packages/cli-provider-protocol";
import { rm } from "node:fs/promises";
import { model as modelSchema } from "../../packages/cli-provider-protocol";
import { CliFailure, failure } from "../response";
import { JsonOnlyRule, jsonLines, succeeds, TurnRules } from "./shared";
import type { Account, Driver } from "./types";

/** Everything Pi can add beyond the model: tools, extensions, MCP, skills, templates, context files, themes. */
const Bare = [
    "--no-tools", "--no-extensions", "--no-mcp", "--no-skills", "--no-prompt-templates",
    "--no-context-files", "--no-themes", "--no-approve", "--no-session",
];

/** Pi's model list over RPC: every model it reaches, as JSON with its window. */
export function piModels(stdout: string, service: string) {
    const reply = jsonLines(stdout).find(event => event.type === "response" && event.command === "get_available_models");
    if (!reply?.success || !Array.isArray(reply.data?.models)) throw new Error("Pi catalog unavailable");
    const models: string[] = [];
    const windows: Record<string, number> = Object.create(null);
    for (const entry of reply.data.models) {
        if (entry?.provider !== service || typeof entry.id !== "string") continue;
        const slug = `${service}/${entry.id}`;
        if (!modelSchema.safeParse(slug).success) continue;
        models.push(slug);
        if (Number.isInteger(entry.contextWindow) && entry.contextWindow > 0) windows[slug] = entry.contextWindow;
    }
    if (!models.length) throw new Error("Empty Pi catalog");
    return { models, windows };
}

async function listModels(account: Account) {
    const child = Bun.spawn(["pi", "--mode", "rpc", ...Bare], {
        stdin: "pipe", stdout: "pipe", stderr: "ignore", timeout: 20000, env: account.env,
    });
    child.stdin.write('{"type":"get_available_models"}\n');
    await child.stdin.flush();
    const decoder = new TextDecoder();
    let text = "";
    try {
        for await (const chunk of child.stdout) {
            text += decoder.decode(chunk, { stream: true });
            if (text.length > 8 * 1024 * 1024) break;
            if (/"command"\s*:\s*"get_available_models"/.test(text) && text.endsWith("\n")) break;
        }
    } finally {
        child.kill();
    }
    return piModels(text, account.service ?? "");
}

export const pi: Driver = {
    provider: "pi",
    title: "Pi",
    binary: "pi",
    services: protocolServices["pi"],
    env: (dir) => (dir ? { PI_CODING_AGENT_DIR: dir } : {}),
    status: (account) => account.service
        ? succeeds(["pi", "auth", "check", "--provider", account.service], account)
        : Promise.resolve(false),
    modelsEnv: "PI_MODELS",
    defaultModels: () => [],
    discover: listModels,
    curated: () => false,
    async turn({ model, prompt, cwd }) {
        // Over 128 KB a single argv entry fails, so the transcript goes in a file Pi reads in.
        await Bun.write(cwd + "/transcript.json", prompt);
        return {
            argv: ["pi", "-p", "--mode", "json", ...Bare, "--model", model,
                "--system-prompt", `${TurnRules}\n${JsonOnlyRule}`, "@transcript.json"],
        };
    },
    parse(stdout) {
        let last: Record<string, any> | undefined;
        for (const event of jsonLines(stdout)) {
            if (event.type === "tool_execution_start") throw new CliFailure("native_action");
            if (event.type === "message_end" && event.message?.role === "assistant") last = event.message;
        }
        if (!last) throw new CliFailure("invalid_output");
        if (last.stopReason === "error" || last.stopReason === "aborted") throw failure(String(last.errorMessage ?? ""));
        const blocks: any[] = Array.isArray(last.content) ? last.content : [];
        if (blocks.some(block => block?.type === "toolCall" || block?.type === "tool_use")) throw new CliFailure("native_action");
        const text = blocks.filter(block => block?.type === "text").map(block => String(block.text ?? "")).join("");
        const u = last.usage;
        return {
            text,
            usage: u && {
                prompt_tokens: (u.input ?? 0) + (u.cacheRead ?? 0) + (u.cacheWrite ?? 0),
                cached_tokens: u.cacheRead,
                completion_tokens: u.output,
            },
        };
    },
    login: (account) => ({ argv: ["pi", "auth", "login", account.service ?? "", "--no-browser"], pty: true }),
    drive(screen, sent) {
        // Copilot asks for a GitHub Enterprise domain first: blank means github.com.
        if (!sent.has("enterprise") && /enterprise/i.test(screen)) return { step: "enterprise", keys: "\r" };
    },
    async logout(account) {
        // One sign-in per account folder: its credential file is the whole of it.
        if (account.env.PI_CODING_AGENT_DIR) await rm(`${account.env.PI_CODING_AGENT_DIR}/auth.json`, { force: true });
    },
};
