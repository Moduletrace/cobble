import { mkdir, readFile, rm } from "node:fs/promises";
import { account as accountSchema, service as serviceSchema, type Provider } from "../packages/cli-provider-protocol";
import { drivers } from "./drivers";
import type { Account } from "./drivers/types";

/**
 * Where an account's sign-in lives. No account is the companion's default
 * login (the CLI's own folders in HOME), which Claude Code and Codex rows
 * from before accounts keep using; any other account gets a folder of its
 * own, which its driver points the CLI at (`CLAUDE_CONFIG_DIR`, `CODEX_HOME`,
 * `PI_CODING_AGENT_DIR`, a HOME of its own...).
 */
export function accountDir(provider: Provider, account?: string) {
    if (!account) return;
    if (!accountSchema.safeParse(account).success) throw new Error("Invalid account");
    return `${process.env.HOME}/accounts/${provider}/${account}`;
}

/** The environment that points one CLI run at an account's folder: nothing of the app's own. */
export function accountEnv(provider: Provider, account?: string, service?: string): Record<string, string | undefined> {
    const { PATH, HOME } = process.env;
    return { PATH, HOME, ...drivers[provider].env(accountDir(provider, account), service) };
}

/** The service an account signed in to, kept in its folder. */
async function readService(provider: Provider, account?: string) {
    const dir = accountDir(provider, account);
    if (!dir) return;
    try {
        const saved = JSON.parse(await readFile(`${dir}/cobble.json`, "utf8"))?.service;
        return serviceSchema.safeParse(saved).success && drivers[provider].services?.includes(saved) ? saved as string : undefined;
    } catch { return; }
}

/** Records the service a new sign-in is for. Only a driver's own services are kept. */
export async function writeService(provider: Provider, account: string | undefined, service: string) {
    const dir = accountDir(provider, account);
    if (!dir || !drivers[provider].services?.includes(service)) throw new Error("Invalid service");
    await ensureAccountDir(provider, account);
    await Bun.write(`${dir}/cobble.json`, JSON.stringify({ service }));
}

/** Everything a driver needs to act for one account. */
export async function accountFor(provider: Provider, account?: string): Promise<Account> {
    const services = drivers[provider].services;
    const service = (await readService(provider, account)) ?? services?.[0];
    return { dir: accountDir(provider, account), env: accountEnv(provider, account, service), service };
}

/** Makes the folder before a sign-in or a turn needs it (Codex wants it to exist). */
export async function ensureAccountDir(provider: Provider, account?: string) {
    const dir = accountDir(provider, account);
    if (dir) await mkdir(dir, { recursive: true, mode: 0o700 });
}

/** Deletes an account's folder, and with it the sign-in. The default login is never removed here. */
export async function removeAccountDir(provider: Provider, account: string) {
    const dir = accountDir(provider, account);
    if (dir) await rm(dir, { recursive: true, force: true });
}

/** The key an account's queue and sign-in are held under. */
export function accountKey(provider: Provider, account?: string) {
    return `${provider}:${account ?? "default"}`;
}
