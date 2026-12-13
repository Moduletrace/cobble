import { mkdir } from "node:fs/promises";
import { CliFailure, failure, schema } from "../response";
import { exists, menuKeys, removeFiles, TurnRules } from "./shared";
import type { Account, Driver } from "./types";

/**
 * Qwen lists its read-only tools to the model whatever the flags say
 * (`--exclude-tools` swaps in others, `--core-tools` narrows nothing), so
 * `--max-tool-calls 0` is the guard: the first native call ends the run
 * before its result reaches the model.
 */
const BudgetAbort = /FatalBudgetExceededError|tool-call budget of 0 exceeded/;

function qwenDir(account: Account) {
    return `${account.env.HOME}/.qwen`;
}

/** Settings that keep the first run from stopping on a theme, trust or update prompt. */
const QuietSettings = JSON.stringify({
    ui: { theme: "Default" }, general: { disableAutoUpdate: true, disableUpdateNag: true },
    security: { folderTrust: { enabled: false } }, privacy: { usageStatisticsEnabled: false }, telemetry: { enabled: false },
});

export const qwenCode: Driver = {
    provider: "qwen-code",
    title: "Qwen Code",
    binary: "qwen",
    // Qwen keeps everything in ~/.qwen: each account is a HOME of its own.
    env: (dir) => (dir ? { HOME: dir } : {}),
    status: (account) => exists(`${qwenDir(account)}/oauth_creds.json`),
    modelsEnv: "QWEN_MODELS",
    defaultModels: () => ["qwen4-max", "qwen3.8-max", "qwen3.7-plus", "qwen3.8-flash", "qwen3-coder-plus"],
    curated: () => true,
    async turn({ model, prompt }) {
        return {
            // --max-tool-calls 0 aborts on the first native tool; the schema's
            // own structured_output call is exempt, and is how the answer arrives.
            argv: ["qwen", "--auth-type", "qwen-subscription", "-m", model, "--output-format", "json",
                "--json-schema", schema, "--max-tool-calls", "0", "--safe-mode", "--approval-mode", "plan",
                "--system-prompt", TurnRules, "Answer the transcript on stdin."],
            stdin: prompt,
        };
    },
    // Qwen can keep running memory work after its answer; the answer is all Cobble needs.
    complete: (stdout) => {
        const text = stdout.trim();
        if (!text.endsWith("]")) return false;
        try { return JSON.parse(text).some((entry: any) => entry?.type === "result"); } catch { return false; }
    },
    // The budget guard aborting the run is a native tool caught, not a crash.
    watch: (stderr) => (BudgetAbort.test(stderr) ? new CliFailure("native_action") : undefined),
    parse(stdout) {
        if (BudgetAbort.test(stdout)) throw new CliFailure("native_action");
        const entries: any[] = JSON.parse(stdout);
        const result = entries.findLast(entry => entry?.type === "result");
        if (!result) throw new CliFailure("invalid_output");
        if (result.is_error || result.subtype !== "success") throw failure(String(result.error?.message ?? result.result ?? ""));
        for (const entry of entries) {
            const blocks = entry?.type === "assistant" && Array.isArray(entry.message?.content) ? entry.message.content : [];
            if (blocks.some((block: any) => block?.type === "tool_use" && block.name !== "structured_output"))
                throw new CliFailure("native_action");
        }
        const u = result.usage;
        return {
            payload: result.structured_output ?? JSON.parse(String(result.result)),
            usage: u && { prompt_tokens: u.input_tokens, cached_tokens: u.cache_read_input_tokens, completion_tokens: u.output_tokens },
        };
    },
    // Qwen signs in only from its interactive screen, through /auth.
    login: () => ({ argv: ["qwen"], pty: true }),
    drive(screen, sent) {
        const recent = screen.slice(-6000);
        // The provider menu (open by itself on a first launch, else from /auth)
        // starts on "Qwen Account with Subscription"; Enter takes it.
        if (!sent.has("subscription") && /Connect a Provider/.test(recent)
            && /›\s*Qwen Account with Subscription/.test(recent))
            return { step: "subscription", keys: "\r" };
        if (!sent.has("trust") && /trust (this|the) folder/i.test(recent)) {
            const keys = menuKeys(recent, /^Trust/i);
            if (keys) return { step: "trust", keys };
        }
        // Typed and then entered apart: Enter in the same write lands before the command's menu takes it.
        if (!sent.has("auth") && !sent.has("subscription") && /Type your message/.test(recent.slice(-1500)))
            return { step: "auth", keys: "/auth" };
        if (sent.has("auth") && !sent.has("auth-enter") && /\/auth/.test(recent.slice(-1500)))
            return { step: "auth-enter", keys: "\r" };
    },
    // Its server failing leaves the screen open on this box until a key is pressed.
    loginFailed: (screen) => /Qwen OAuth Authentication (Error|Timeout)/.test(screen.slice(-4000)),
    loginDone: (account) => exists(`${qwenDir(account)}/oauth_creds.json`),
    async logout(account) {
        await removeFiles([`${qwenDir(account)}/oauth_creds.json`]);
    },
};

/** Run before a Qwen sign-in: the quiet settings, unless the account already has its own. */
export async function prepareQwen(account: Account) {
    const dir = qwenDir(account);
    await mkdir(dir, { recursive: true, mode: 0o700 });
    if (!(await exists(`${dir}/settings.json`))) await Bun.write(`${dir}/settings.json`, QuietSettings);
}
