import { z } from "zod";
import { chmod, rm } from "node:fs/promises";
import { account as accountSchema, generation, kind, model, maxBytes, socketPath, testedVersions, version, type Provider } from "../packages/cli-provider-protocol";
import { CliFailure } from "./response";
import { cancelLogin, cancelLogins, login } from "./login";
import { accountEnv, accountKey, removeAccountDir } from "./accounts";
import { loginRequest } from "../packages/cli-provider-protocol/login";
import { turn } from "./turn";
import { discoverCodex } from "./catalog";
import { claudeDefaultModels, claudeWindow } from "./claude-catalog";
import { enqueue } from "./queue";

// Each running generation, with the account it runs on, so removing an
// account stops its work.
const active = new Map<string, { controller: AbortController; key: string }>();
const json = (body: object, status = 200) => Response.json({ version, ...body }, { status });

async function inspect(provider: Provider, discover = false, account?: string) {
    const claude = provider === "claude-code";
    const executable = claude ? "claude" : "codex";
    let cli_version = "";
    let authenticated = false;
    try {
        const check = Bun.spawn([executable, "--version"], { stdout: "pipe", stderr: "ignore", timeout: 5000 });
        const output = await new Response(check.stdout).text();
        cli_version = output.match(/\d+\.\d+\.\d+/)?.[0] ?? "";
        if (await check.exited === 0 && cli_version) {
            const auth = Bun.spawn(claude ? ["claude", "auth", "status"] : ["codex", "login", "status"],
                { stdout: "ignore", stderr: "ignore", timeout: 5000, env: { ...process.env, ...accountEnv(provider, account) } });
            authenticated = await auth.exited === 0;
        }
    } catch { /* Missing binary or inaccessible login state. */ }
    const defaults = claude ? claudeDefaultModels().join(",") : "gpt-5.6-luna";
    const configured = claude ? process.env.CLAUDE_MODELS : process.env.CODEX_MODELS;
    const models = [...new Set((configured || defaults).split(",").map(s => s.trim()).filter(s => model.safeParse(s).success))];
    const windows: Record<string, number> = Object.create(null);
    if (claude) for (const slug of models) windows[slug] = claudeWindow(slug);
    const state = { version, provider, installed: !!cli_version, cli_version, authenticated, models, windows };
    if (discover && !claude && authenticated && cli_version === testedVersions.codex) {
        try {
            const found = await discoverCodex(accountEnv(provider, account));
            if (!configured) return { ...state, ...found };
            // A curated list keeps its models and borrows the windows Codex knows.
            for (const slug of models) if (found.windows[slug]) windows[slug] = found.windows[slug];
            return state;
        } catch {
            // An empty discovery must never retire previously synced rows.
            return configured ? state : { ...state, models: [] };
        }
    }
    return state;
}

export async function handle(req: Request) {
    const path = new URL(req.url).pathname;
    if (path === "/v1/health") return json({ ready: true });
    if (path === "/v1/providers" && req.method === "GET")
        return json({ providers: await Promise.all(kind.options.map(provider => inspect(provider))) });
    const provider = kind.safeParse(path.match(/^\/v1\/providers\/([^/]+)\/models$/)?.[1]);
    if (provider.success && req.method === "GET") {
        const raw = new URL(req.url).searchParams.get("account");
        const account = raw === null ? undefined : accountSchema.safeParse(raw);
        if (account && !account.success) return json({ error: "invalid_request" }, 400);
        return json(await inspect(provider.data, true, account?.data));
    }
    if (req.method !== "POST") return json({ error: "invalid_request" }, 404);
    if (path === "/v1/login") {
        const input = loginRequest.safeParse(await req.json().catch(() => null));
        if (!input.success) return json({ error: "invalid_request" }, 400);
        if (input.data.action === "start" || input.data.action === "logout") {
            const info = await inspect(input.data.provider, false, input.data.account);
            if (info.cli_version !== testedVersions[input.data.provider]) return json({ error: "incompatible" }, 409);
            if (input.data.action === "start" && info.authenticated) return json({ state: "connected" });
        }
        return json(await login(input.data));
    }
    if (path === "/v1/accounts/remove") {
        const input = z.strictObject({ provider: kind, account: accountSchema }).safeParse(await req.json().catch(() => null));
        if (!input.success) return json({ error: "invalid_request" }, 400);
        const { provider: removed, account } = input.data;
        const key = accountKey(removed, account);
        cancelLogin(removed, account);
        for (const entry of active.values())
            if (entry.key === key) entry.controller.abort(new CliFailure("cancelled"));
        await removeAccountDir(removed, account);
        return json({});
    }
    if (path.startsWith("/v1/cancel/")) {
        active.get(path.slice("/v1/cancel/".length))?.controller.abort(new CliFailure("cancelled"));
        return json({});
    }
    if (path !== "/v1/generate") return json({ error: "invalid_request" }, 404);
    const parsed = generation.safeParse(await req.json().catch(() => null));
    if (!parsed.success || active.has(parsed.data.request_id)) return json({ error: "invalid_request" }, 400);
    const input = parsed.data;
    const started = Date.now();
    const controller = new AbortController();
    const signal = controller.signal;
    const cancel = () => controller.abort(new CliFailure("cancelled"));
    const timer = setTimeout(() => controller.abort(new CliFailure("timeout")), input.timeout_ms);
    const key = accountKey(input.provider, input.account);
    active.set(input.request_id, { controller, key });
    req.signal.addEventListener("abort", cancel, { once: true });
    if (req.signal.aborted) cancel();
    let queue_ms = 0;
    let retries = 0;
    try {
        const answer = await enqueue(key, signal, async () => {
            queue_ms = Date.now() - started;
            const info = await inspect(input.provider, false, input.account);
            if (!info.installed) throw new CliFailure("process");
            if (info.cli_version !== testedVersions[input.provider]) throw new CliFailure("incompatible");
            if (!info.authenticated) throw new CliFailure("authentication");
            const curated = input.provider === "claude-code" || process.env.CODEX_MODELS;
            if (curated && !info.models.includes(input.model)) throw new CliFailure("process");
            const params = { ...input, signal, deadline: started + input.timeout_ms };
            try {
                return await turn(params);
            } catch (error) {
                if (!(error instanceof CliFailure) || error.kind !== "invalid_output") throw error;
                retries++;
                return await turn(params);
            }
        });
        return json({ request_id: input.request_id, ...answer, retries, queue_ms, duration_ms: Date.now() - started });
    } catch (err) {
        const error = signal.reason ?? err;
        return json({ error: error instanceof CliFailure ? error.kind : "process" }, 502);
    } finally {
        clearTimeout(timer);
        req.signal.removeEventListener("abort", cancel);
        active.delete(input.request_id);
    }
}

if (import.meta.main) {
    const unix = process.env.COBBLE_CLI_SOCKET || socketPath;
    await rm(unix, { force: true });
    const server = Bun.serve({ unix, maxRequestBodySize: maxBytes,
        fetch(req, server) { server.timeout(req, 0); return handle(req); }, error: () => json({ error: "process" }, 500) });
    await chmod(unix, 0o600);
    const shutdown = () => {
        cancelLogins();
        for (const { controller } of active.values()) controller.abort(new CliFailure("cancelled"));
        void server.stop(true);
    };
    process.on("SIGTERM", shutdown);
    process.on("SIGINT", shutdown);
}
