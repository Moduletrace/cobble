import binaryVersion from "./binary-version";
import { z } from "zod";
import { chmod, rm } from "node:fs/promises";
import { account as accountSchema, generation, kind, model, maxBytes, socketPath, testedVersions, version, type Provider } from "../packages/cli-provider-protocol";
import { CliFailure } from "./response";
import { cancelLogin, cancelLogins, login } from "./login";
import { accountFor, accountKey, removeAccountDir, writeService } from "./accounts";
import { loginRequest } from "../packages/cli-provider-protocol/login";
import { turn } from "./turn";
import { drivers } from "./drivers";
import { enqueue } from "./queue";
import { warmRequest } from "../packages/cli-provider-protocol";
import { closeStandbys, forgetStandby, warmStandby } from "./standby";

// Each running generation, with the account it runs on, so removing an
// account stops its work.
const active = new Map<string, { controller: AbortController; key: string }>();
const json = (body: object, status = 200) => Response.json({ version, ...body }, { status });

async function inspect(provider: Provider, discover = false, account?: string) {
    const driver = drivers[provider];
    const identity = await accountFor(provider, account);
    const cli_version = await binaryVersion({ provider, env: identity.env });
    const authenticated = !!cli_version && await driver.status(identity).catch(() => false);
    const configured = process.env[driver.modelsEnv];
    const listed = configured ? configured.split(",") : driver.defaultModels(identity);
    const models = [...new Set(listed.map(s => s.trim()).filter(s => model.safeParse(s).success))];
    const windows: Record<string, number> = Object.create(null);
    for (const slug of models) {
        const known = driver.window?.(slug);
        if (known) windows[slug] = known;
    }
    const state = { version, provider, installed: !!cli_version, cli_version, authenticated, models, windows };
    if (discover && driver.discover && authenticated && cli_version === testedVersions[provider]) {
        try {
            const found = await driver.discover(identity);
            if (!configured) return { ...state, ...found };
            // Only return metadata for models on the curated list.
            const names: Record<string, string> = Object.create(null);
            for (const slug of models) {
                if (found.windows[slug]) windows[slug] = found.windows[slug];
                if (found.names?.[slug]) names[slug] = found.names[slug];
            }
            return { ...state, names };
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
    if (path === "/v1/warm") {
        const parsed = warmRequest.safeParse(await req.json().catch(() => null));
        if (!parsed.success) return json({ error: "invalid_request" }, 400);
        const { provider, account } = parsed.data;
        const info = await inspect(provider, false, account);
        if (!info.authenticated || info.cli_version !== testedVersions[provider])
            return json({ error: "unavailable" }, 409);
        if (drivers[provider].curated(await accountFor(provider, account)) && !info.models.includes(parsed.data.model))
            return json({ error: "model_unavailable" }, 400);
        await warmStandby(parsed.data);
        return json({});
    }
    if (path === "/v1/login") {
        const input = loginRequest.safeParse(await req.json().catch(() => null));
        if (!input.success) return json({ error: "invalid_request" }, 400);
        if (input.data.action === "start" || input.data.action === "logout") {
            forgetStandby(accountKey(input.data.provider, input.data.account));
            // The service is the account's before anything checks whether it is signed in.
            const services = drivers[input.data.provider].services;
            if (input.data.action === "start" && services && input.data.account) {
                const service = input.data.service ?? services[0]!;
                if (!services.includes(service)) return json({ error: "invalid_request" }, 400);
                await writeService(input.data.provider, input.data.account, service);
            }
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
        forgetStandby(key);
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
            if (!info.installed) throw new CliFailure("startup");
            if (info.cli_version !== testedVersions[input.provider]) throw new CliFailure("incompatible");
            if (!info.authenticated) throw new CliFailure("authentication");
            const curated = drivers[input.provider].curated(await accountFor(input.provider, input.account));
            if (curated && !info.models.includes(input.model)) throw new CliFailure("model_unavailable");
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
        if (error instanceof CliFailure) return json({ error: error.kind, prompt_bytes: error.prompt_bytes }, 502);
        return json({ error: "process" }, 502);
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
        closeStandbys();
        cancelLogins();
        for (const { controller } of active.values()) controller.abort(new CliFailure("cancelled"));
        void server.stop(true);
    };
    process.on("SIGTERM", shutdown);
    process.on("SIGINT", shutdown);
}
