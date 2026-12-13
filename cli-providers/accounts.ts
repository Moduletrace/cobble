import { mkdir, rm } from "node:fs/promises";
import { account as accountSchema, type Provider } from "../packages/cli-provider-protocol";

/**
 * Where an account's sign-in lives. No account is the companion's default
 * login (the CLI's own folders in HOME), which installs from before
 * accounts keep using; any other account gets a folder of its own, which
 * the CLI is pointed at through `CLAUDE_CONFIG_DIR` or `CODEX_HOME`.
 */
export function accountDir(provider: Provider, account?: string) {
    if (!account) return;
    if (!accountSchema.safeParse(account).success) throw new Error("Invalid account");
    return `${process.env.HOME}/accounts/${provider}/${account}`;
}

/** The environment that points one CLI run at an account's folder. */
export function accountEnv(provider: Provider, account?: string): Record<string, string | undefined> {
    const dir = accountDir(provider, account);
    if (!dir) return { CODEX_HOME: process.env.CODEX_HOME, CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR };
    return provider === "claude-code" ? { CLAUDE_CONFIG_DIR: dir } : { CODEX_HOME: dir };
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
