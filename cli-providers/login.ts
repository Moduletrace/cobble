import { validLink, type LoginRequest, type LoginResult } from "../packages/cli-provider-protocol/login";
import type { Provider } from "../packages/cli-provider-protocol";
import { accountEnv, accountKey, ensureAccountDir } from "./accounts";

type Session = {
    id: string;
    result: LoginResult;
    stop: () => void;
    confirm: (code: string) => void;
};
// One sign-in at a time per account (`accountKey`).
const sessions = new Map<string, Session>();

// CLI output can contain private diagnostics. Only surface documented sign-in fields.
export function readChallenge(provider: Provider, output: string): LoginResult | undefined {
    const clean = Bun.stripANSI(output);
    const link = clean.match(/https:\/\/[^\s]+(?=\s)/g)?.find(value => validLink(provider, value));
    if (!link) return;
    if (provider === "claude-code") return { state: "waiting", link };
    const deviceCode = clean.match(/\b[A-Z0-9]{3,6}-[A-Z0-9]{3,6}(?=\s)/)?.[0];
    if (deviceCode) return { state: "waiting", link, deviceCode };
}

export function cancelLogins() {
    for (const session of sessions.values()) session.stop();
}

/** Ends an account's sign-in, if one is under way (its folder is being removed). */
export function cancelLogin(provider: Provider, account?: string) {
    sessions.get(accountKey(provider, account))?.stop();
}

export async function login(input: LoginRequest): Promise<LoginResult> {
    const { provider, account, id, action } = input;
    // Before the busy check, so nothing awaits between it and `sessions.set`.
    if (action === "start" || action === "logout") await ensureAccountDir(provider, account);
    const key = accountKey(provider, account);
    const existing = sessions.get(key);
    if (existing?.id === id) {
        if (action === "cancel") existing.stop();
        if (action === "confirm" && existing.result.state === "waiting") existing.confirm(input.code);
        return existing.result;
    }
    if (action !== "start" && action !== "logout") return { state: "cancelled" };
    if (existing && ["starting", "waiting", "checking"].includes(existing.result.state)) return { state: "busy" };
    existing?.stop();
    const logout = action === "logout";
    const command = provider === "claude-code"
        ? ["claude", "auth", logout ? "logout" : "login"]
        : logout ? ["codex", "logout"] : ["codex", "login", "--device-auth"];
    const child = Bun.spawn(command, {
        stdin: "pipe", stdout: "pipe", stderr: "pipe", detached: true,
        env: { HOME: process.env.HOME, PATH: process.env.PATH, BROWSER: "false", NO_COLOR: "1", ...accountEnv(provider, account) },
    });
    let finished = false;
    const session: Session = {
        id, result: { state: "starting" },
        stop() {
            if (sessions.get(key) !== session) return;
            sessions.delete(key);
            clearTimeout(timer);
            session.result = { state: "cancelled" };
            if (!finished) {
                try { process.kill(-child.pid, "SIGKILL"); } catch { child.kill(); }
            }
        },
        confirm(code) {
            session.result = { state: "checking" };
            try { child.stdin.write(code + "\n"); void child.stdin.flush(); } catch { session.stop(); }
        },
    };
    const timer = setTimeout(session.stop, logout ? 30000 : 10 * 60000);
    sessions.set(key, session);
    async function read(stream: ReadableStream<Uint8Array>) {
        const decoder = new TextDecoder();
        let data = "";
        for await (const chunk of stream) {
            if (session.result.state !== "starting" || logout) continue;
            data += decoder.decode(chunk, { stream: true });
            if (data.length > 32768) return session.stop();
            const result = readChallenge(provider, data);
            if (result) session.result = result;
        }
    }
    void Promise.all([child.exited, read(child.stdout), read(child.stderr)]).then(([code]) => {
        finished = true;
        session.result = { state: code === 0 ? (logout ? "signed_out" : "connected") : "failed" };
    }).catch(session.stop);
    return session.result;
}
