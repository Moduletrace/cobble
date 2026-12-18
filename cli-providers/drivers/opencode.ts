import { services as protocolServices } from "../../packages/cli-provider-protocol";
import { readFile, rm } from "node:fs/promises";
import { model as modelSchema } from "../../packages/cli-provider-protocol";
import { CliFailure, failure } from "../response";
import { JsonOnlyRule, jsonLines, menuKeys, output, TurnRules } from "./shared";
import type { Account, Driver } from "./types";

/**
 * Every permission denied, which opencode documents as removing the tool
 * from the model altogether; no sharing, updates, snapshots, LSP,
 * formatters, MCP servers, plugins or instruction files. `--pure` drops
 * external plugins too.
 */
const Lockdown = JSON.stringify({
    $schema: "https://opencode.ai/config.json",
    permission: "deny", share: "disabled", autoupdate: false, snapshot: false,
    lsp: false, formatter: false, mcp: {}, plugin: [], instructions: [],
});

/** opencode's own free models need no sign-in; the others are a subscription it signs in to. */
const FreeService = "opencode";

function authFile(account: Account) {
    return `${account.env.XDG_DATA_HOME ?? `${account.env.HOME}/.local/share`}/opencode/auth.json`;
}

/** `opencode models <service> --verbose`: an id line, then that model's JSON. */
export function opencodeModels(text: string) {
    const models: string[] = [];
    const windows: Record<string, number> = Object.create(null);
    let current: string | undefined;
    let block = "";
    const flush = () => {
        if (!current) return;
        try {
            // The model's JSON alone: a stray line after it never spoils the window.
            const context = JSON.parse(block.slice(block.indexOf("{"), block.lastIndexOf("}") + 1))?.limit?.context;
            if (Number.isInteger(context) && context > 0) windows[current] = context;
        } catch { /* A model without metadata still counts. */ }
    };
    for (const line of text.split(/\r?\n/)) {
        if (/^[\w.-]+\/[\w.:-]+$/.test(line.trim())) {
            flush();
            current = modelSchema.safeParse(line.trim()).success ? line.trim() : undefined;
            if (current) models.push(current);
            block = "";
        } else block += line + "\n";
    }
    flush();
    if (!models.length) throw new Error("Empty opencode catalog");
    return { models, windows };
}

export const opencode: Driver = {
    provider: "opencode",
    title: "OpenCode",
    binary: "opencode",
    services: protocolServices["opencode"],
    env: (dir) => (dir ? {
        XDG_DATA_HOME: `${dir}/data`, XDG_CONFIG_HOME: `${dir}/config`,
        XDG_CACHE_HOME: `${dir}/cache`, XDG_STATE_HOME: `${dir}/state`,
        OPENCODE_CONFIG_CONTENT: Lockdown,
    } : { OPENCODE_CONFIG_CONTENT: Lockdown }),
    async status(account) {
        const service = account.service ?? FreeService;
        if (service === FreeService) return true;
        try {
            return !!JSON.parse(await readFile(authFile(account), "utf8"))?.[service];
        } catch { return false; }
    },
    modelsEnv: "OPENCODE_MODELS",
    defaultModels: () => [],
    async discover(account) {
        return opencodeModels(await output(["opencode", "models", account.service ?? FreeService, "--verbose"], account, 30000));
    },
    curated: () => false,
    async turn({ model, prompt }) {
        return {
            // Logs to stderr at ERROR only: a refused call (a spent free tier) is
            // retried forever, so `watch` ends the turn when one is logged.
            argv: ["opencode", "run", "--pure", "--format", "json", "--print-logs", "--log-level", "ERROR",
                "-m", model, `${TurnRules}\n${JsonOnlyRule}\nThe transcript follows on stdin.`],
            stdin: prompt,
        };
    },
    watch(stderr) {
        const line = stderr.split("\n").find(entry => /level=ERROR/.test(entry) && /stream error|APICallError|ModelNotFoundError/i.test(entry));
        return line ? failure(line) : undefined;
    },
    parse(stdout) {
        let text = "";
        let prompt = 0, cached = 0, completion = 0, counted = false;
        for (const event of jsonLines(stdout)) {
            if (event.type === "error") throw failure(String(event.error?.data?.message ?? event.error?.message ?? ""));
            if (event.type === "tool_use" || event.part?.type === "tool") throw new CliFailure("native_action");
            if (event.type === "text" && typeof event.part?.text === "string") text += event.part.text;
            const tokens = event.type === "step_finish" ? event.part?.tokens : undefined;
            if (tokens) {
                counted = true;
                const read = tokens.cache?.read ?? 0;
                prompt += (tokens.input ?? 0) + read + (tokens.cache?.write ?? 0);
                cached += read;
                completion += tokens.output ?? 0;
            }
        }
        if (!text.trim()) throw new CliFailure("invalid_output");
        return { text, usage: counted ? { prompt_tokens: prompt, cached_tokens: cached, completion_tokens: completion } : undefined };
    },
    login(account) {
        const service = account.service ?? FreeService;
        if (service === FreeService) return;
        return { argv: ["opencode", "auth", "login", "-p", service], pty: true };
    },
    drive(screen, sent) {
        // Copilot asks which GitHub first; OpenAI asks how to sign in.
        if (!sent.has("github") && /GitHub deployment type/i.test(screen)) {
            const keys = menuKeys(screen, /GitHub\.com/i);
            if (keys) return { step: "github", keys };
        }
        if (!sent.has("method") && /(login|auth|sign.?in) method|Select.*method/i.test(screen)) {
            const keys = menuKeys(screen, /headless|device|code/i);
            if (keys) return { step: "method", keys };
        }
    },
    async logout(account) {
        await rm(authFile(account), { force: true });
    },
};
