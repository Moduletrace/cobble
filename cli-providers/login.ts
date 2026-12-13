import { validLink, type LoginRequest, type LoginResult } from "../packages/cli-provider-protocol/login";
import type { Provider } from "../packages/cli-provider-protocol";
import { accountFor, accountKey, ensureAccountDir, writeService } from "./accounts";
import { drivers } from "./drivers";
import { prepareQwen } from "./drivers/qwen-code";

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
    const clean = Bun.stripANSI(output).replace(/\r/g, "\n");
    const link = clean.match(/https:\/\/[^\s"'<>]+(?=[\s"'<>])/g)?.find(value => validLink(provider, value));
    if (!link) return;
    const deviceCode = clean.match(/(?<![\w-])[A-Z0-9]{3,8}-[A-Z0-9]{3,8}(?![\w-])/)?.[0]
        ?? new URL(link).searchParams.get("user_code")?.match(/^[A-Z0-9]{3,8}-[A-Z0-9]{3,8}$/)?.[0];
    if (deviceCode) return { state: "waiting", link, deviceCode };
    // Codex always shows its device code; a link alone there is half a challenge.
    if (provider === "codex") return;
    // A link with no code to type means the page ends with one to paste back.
    return { state: "waiting", link, paste: true };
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
    const driver = drivers[provider];
    if (action === "start" || action === "logout") await ensureAccountDir(provider, account);
    const key = accountKey(provider, account);
    const existing = sessions.get(key);
    if (existing?.id === id) {
        if (action === "cancel") existing.stop();
        if (action === "confirm" && existing.result.state === "waiting" && existing.result.paste) existing.confirm(input.code);
        return existing.result;
    }
    if (action !== "start" && action !== "logout") return { state: "cancelled" };
    if (existing && ["starting", "waiting", "checking"].includes(existing.result.state)) return { state: "busy" };
    existing?.stop();
    // Hold the account's slot before anything awaits, so a second start finds it busy.
    let finished = false;
    let started = false;
    const session: Session = {
        id, result: { state: "starting" },
        stop() {
            if (sessions.get(key) !== session) return;
            sessions.delete(key);
            session.result = { state: "cancelled" };
            if (!started) return;
            clearTimeout(timer);
            clearInterval(watcher);
            if (!finished) kill();
        },
        confirm(code) {
            if (!started) return;
            session.result = { state: "checking" };
            try { write(code + (plan!.pty ? "\r" : "\n")); } catch { session.stop(); }
        },
    };
    sessions.set(key, session);
    const release = (result: LoginResult) => {
        if (sessions.get(key) === session) sessions.delete(key);
        return result;
    };
    if (action === "logout") {
        await driver.logout(await accountFor(provider, account));
        return release({ state: "signed_out" });
    }
    // A sign-in names its service once, at the start; the account keeps it.
    if (driver.services) {
        const service = (input.action === "start" ? input.service : undefined) ?? driver.services[0]!;
        if (!driver.services.includes(service)) return release({ state: "failed" });
        if (account) await writeService(provider, account, service);
    }
    const identity = await accountFor(provider, account);
    const plan = driver.login(identity);
    if (!plan) return release({ state: "connected" });
    if (provider === "qwen-code") await prepareQwen(identity);
    // Cancelled while the folder was being prepared.
    if (sessions.get(key) !== session) return session.result;
    let screen = "";
    const sent = new Set<string>();
    // Keys written that the screen hasn't answered yet: some CLIs draw a menu
    // before they read the keyboard (opencode drops an Enter sent in its first
    // seconds), so unanswered keys are sent again. Any output answers them.
    let unanswered: { keys: string; at: number; tries: number } | undefined;
    // BROWSER=false: every CLI prints its link instead of opening one.
    const env = { ...identity.env, BROWSER: "false", NO_COLOR: "1", TERM: "xterm-256color" };
    function take(text: string) {
        if (session.result.state !== "starting" && session.result.state !== "waiting") return;
        screen = (screen + text).slice(-65536);
        unanswered = undefined;
        const plain = Bun.stripANSI(screen).replace(/\r/g, "\n");
        if (driver.loginFailed?.(plain)) {
            finished = true;
            session.result = { state: "failed" };
            return kill();
        }
        const keys = driver.drive?.(plain, sent);
        if (keys) {
            sent.add(keys.step);
            // A beat before each keystroke: a screen still drawing drops what arrives mid-frame.
            setTimeout(() => {
                if (sessions.get(key) !== session || finished) return;
                try { write(keys.keys); } catch { return session.stop(); }
                unanswered = { keys: keys.keys, at: Date.now(), tries: 1 };
            }, 400);
        }
        const result = readChallenge(provider, screen);
        // A device code printed after its link still replaces the paste field.
        if (result && (session.result.state === "starting" || (result.deviceCode && !session.result.deviceCode)))
            session.result = result;
    }
    const decoder = new TextDecoder();
    const child = plan.pty
        ? Bun.spawn(plan.argv, {
            cwd: identity.dir ?? process.env.HOME, env, detached: true,
            // Wide enough that no CLI wraps a sign-in link across lines.
            terminal: { cols: 1000, rows: 50, data: (_terminal, data) => take(decoder.decode(data, { stream: true })) },
        })
        : Bun.spawn(plan.argv, { cwd: identity.dir ?? process.env.HOME, env, detached: true, stdin: "pipe", stdout: "pipe", stderr: "pipe" });
    function write(text: string) {
        if (plan!.pty) child.terminal!.write(text);
        else {
            const stdin = child.stdin as import("bun").FileSink;
            stdin.write(text);
            void stdin.flush();
        }
    }
    function kill() {
        try { process.kill(-child.pid, "SIGKILL"); } catch { child.kill(); }
    }
    started = true;
    const timer = setTimeout(session.stop, 10 * 60000);
    // Resends unanswered keys, and ends a sign-in that never exits on its own
    // once its credential exists.
    const watcher = setInterval(async () => {
        if (unanswered && Date.now() - unanswered.at >= 2500 && unanswered.tries < 4) {
            try { write(unanswered.keys); } catch { return session.stop(); }
            unanswered = { ...unanswered, at: Date.now(), tries: unanswered.tries + 1 };
        }
        if (!driver.loginDone || finished || !(await driver.loginDone(identity))) return;
        finished = true;
        clearInterval(watcher);
        session.result = { state: "connected" };
        kill();
    }, 2000);
    async function read(stream: ReadableStream<Uint8Array>) {
        const local = new TextDecoder();
        let size = 0;
        for await (const chunk of stream) {
            size += chunk.length;
            if (size > 65536) return session.stop();
            take(local.decode(chunk, { stream: true }));
        }
    }
    const streams = plan.pty ? [] : [read(child.stdout as ReadableStream<Uint8Array>), read(child.stderr as ReadableStream<Uint8Array>)];
    void Promise.all([child.exited, ...streams]).then(([code]) => {
        clearInterval(watcher);
        if (finished) return;
        finished = true;
        if (session.result.state === "cancelled") return;
        session.result = { state: code === 0 ? "connected" : "failed" };
    }).catch(session.stop);
    return session.result;
}
