import { copilotFusion } from "@/packages/cli-provider-protocol/copilot-fusion";
import { loginResult, validLink, type LoginRequest } from "@/packages/cli-provider-protocol/login";
import BunSQLite from "@moduletrace/bun-sqlite";
import { AppData } from "@/src/data/app-data";
import { antigravityPromptBytes, errors, generation, kind, maxBytes, result, status, testedVersions, version, type Provider } from "@/packages/cli-provider-protocol";
import HarnessError from "../../harness-error";
import type { HarnessChatParams } from "../../types";

type Failure = keyof typeof errors;
export function refusal(error: Failure) {
    return new HarnessError({
        message: errors[error],
        code: error === "cancelled" ? "aborted" : "provider",
        status: error === "rate_limit" ? 429 : undefined,
        timed_out: error === "timeout",
        provider_wide: ["authentication", "rate_limit", "incompatible", "startup", "unavailable"].includes(error),
        // Another model or a retry gets the same oversized transcript.
        fatal: error === "context_overflow",
        retryable: ["busy", "rate_limit", "provider_temporary", "timeout", "unavailable"].includes(error),
    });
}

export function cliConfigured() {
    return !!process.env.COBBLE_CLI_SOCKET;
}

async function assertEnabled(id: number, provider: Provider) {
    if (!cliConfigured()) throw refusal("unavailable");
    const result = await BunSQLite.sql<{ id: number }>({
        sql: "SELECT id FROM harness_providers WHERE id = ? AND kind = ? AND enabled = 1",
        values: [id, provider],
    });
    if (!result.success) throw refusal("unavailable");
    if (!result.payload?.length) throw refusal("disabled");
}

async function request(path: string, signal: AbortSignal, body?: string) {
    try {
        const response = await fetch("http://localhost/v1/" + path, {
            unix: process.env.COBBLE_CLI_SOCKET!, method: body === undefined ? "GET" : "POST",
            body, signal, redirect: "error", headers: { "content-type": "application/json" },
        });
        const data = await response.json() as { version: number; error?: Failure | "opencode_free_restricted"; prompt_bytes?: number };
        if (data.version !== version) throw refusal("incompatible");
        // Older companions misclassified OpenCode's free usage limit.
        if (data.error === "opencode_free_restricted") throw refusal("rate_limit");
        if (data.error === "prompt_too_large" && typeof data.prompt_bytes === "number" && Number.isSafeInteger(data.prompt_bytes)) {
            throw new HarnessError({
                message: `The Antigravity prompt is ${data.prompt_bytes} bytes. Its command-line limit is ${antigravityPromptBytes} bytes. Start a new session or select another provider.`,
                retryable: false,
            });
        }
        if (!response.ok || data.error)
            throw refusal(data.error && Object.hasOwn(errors, data.error) ? data.error : "process");
        return data;
    } catch (error) {
        if (error instanceof HarnessError) throw error;
        throw refusal(signal.aborted ? "timeout" : "unavailable");
    }
}

// Per account: `claude-code:default` is the companion's default login.
const cache = new Map<string, { until: number; info: ReturnType<typeof status.parse> }>();
const cacheKey = (provider: Provider, account?: string) => `${provider}:${account ?? "default"}`;

export async function cliStatus(provider: Provider, refresh = false, account?: string) {
    if (!cliConfigured()) throw refusal("unavailable");
    const key = cacheKey(provider, account);
    const cached = cache.get(key);
    if (!refresh && cached && cached.until > Date.now()) return cached.info;
    cache.delete(key);
    const query = account ? "?account=" + account : "";
    const parsed = status.safeParse(await request("providers/" + provider + "/models" + query, AbortSignal.timeout(60000)));
    if (!parsed.success || parsed.data.provider !== provider) throw refusal("incompatible");
    if (parsed.data.installed && parsed.data.cli_version !== testedVersions[provider]) throw refusal("incompatible");
    cache.set(key, { until: Date.now() + 15000, info: parsed.data });
    return parsed.data;
}

export async function cliModels(provider: Provider, refresh = false, account?: string) {
    const info = await cliStatus(provider, refresh, account);
    if (!info.installed) throw refusal("startup");
    if (!info.authenticated) throw refusal("authentication");
    if (!info.models.length) throw refusal("discovery");
    return info.models.map(slug => ({
        slug,
        name: (provider === "copilot" && copilotFusion.find(option => option.slug === slug)?.name) ||
            (info.names?.[slug] ?? slug) + " (CLI)",
        free: false, input_modalities: ["text"], output_modalities: ["text"],
        supports_tools: true, supported_parameters: [], context_length: info.windows?.[slug],
    }));
}

export async function warmCli({ candidate }: Pick<HarnessChatParams, "candidate">) {
    const provider = kind.safeParse(candidate.provider.kind);
    if (!provider.success || !cliConfigured() || !candidate.provider.id || candidate.source === "auto") return;
    await assertEnabled(candidate.provider.id, provider.data);
    await request("warm", AbortSignal.timeout(12000), JSON.stringify({
        provider: provider.data, account: candidate.provider.cli_account, model: candidate.model.slug,
    })).catch(() => {});
}

export async function chat({ candidate, messages, tools, signal }: HarnessChatParams) {
    const provider = kind.parse(candidate.provider.kind);
    const id = candidate.provider.id;
    if (!id || candidate.source === "auto") throw refusal("disabled");
    const request_id = crypto.randomUUID();
    const timeout_ms = Math.min(600000, AppData.HarnessRequestTimeoutMs);
    const account = candidate.provider.cli_account;
    const input = generation.safeParse({ request_id, provider, ...(account ? { account } : {}),
        model: candidate.model.slug, messages, tools: tools ?? [], timeout_ms });
    if (!input.success) throw refusal("invalid_request");
    const body = JSON.stringify(input.data);
    const bytes = Buffer.byteLength(body);
    if (bytes > maxBytes) throw new HarnessError({
        message: `The CLI request is ${bytes} bytes. The limit is ${maxBytes} bytes.`,
        retryable: false,
    });
    await assertEnabled(id, provider);
    if (signal.aborted) throw refusal("cancelled");
    const controller = new AbortController();
    const stop = (error: HarnessError) => {
        if (controller.signal.aborted) return;
        controller.abort(error);
        void request("cancel/" + request_id, AbortSignal.timeout(2000), "").catch(() => {});
    };
    const abort = () => stop(refusal("cancelled"));
    signal.addEventListener("abort", abort, { once: true });
    const timer = setTimeout(() => stop(refusal("timeout")), timeout_ms + 1000);
    const guard = setInterval(() => {
        void assertEnabled(id, provider).catch(error => stop(error instanceof HarnessError ? error : refusal("unavailable")));
    }, 1000);
    try {
        const answer = result.safeParse(await request("generate", controller.signal, body));
        if (!answer.success || answer.data.request_id !== request_id) throw refusal("invalid_output");
        await assertEnabled(id, provider);
        controller.signal.throwIfAborted();
        return answer.data;
    } catch (error) {
        cache.delete(cacheKey(provider, account));
        throw controller.signal.reason ?? error;
    } finally {
        clearTimeout(timer);
        clearInterval(guard);
        signal.removeEventListener("abort", abort);
    }
}

// Bind the companion handle to this authenticated browser without sending its cookie.
export async function cliLogin(input: LoginRequest, csrf: string) {
    const handle = new Bun.CryptoHasher("sha256").update(csrf).update(input.id).digest("hex").slice(0, 32);
    if (!cliConfigured()) throw refusal("unavailable");
    const payload = JSON.stringify({ ...input, id: handle });
    const data = loginResult.safeParse(await request("login", AbortSignal.timeout(12000), payload));
    if (!data.success || (data.data.link && !validLink(input.provider, data.data.link))) throw refusal("incompatible");
    if (data.data.state === "connected" || data.data.state === "signed_out") cache.delete(cacheKey(input.provider, input.account));
    return data.data;
}

/**
 * Deletes an account's sign-in from the companion, once its provider row is
 * gone. Best effort: the companion being down leaves only a folder nothing
 * points at.
 */
export async function cliRemoveAccount(provider: Provider, account: string) {
    if (!cliConfigured()) return;
    cache.delete(cacheKey(provider, account));
    await request("accounts/remove", AbortSignal.timeout(10000), JSON.stringify({ provider, account })).catch(() => {});
}
