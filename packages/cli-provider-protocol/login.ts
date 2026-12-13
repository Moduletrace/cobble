import { z } from "zod";
import { account, kind, service, type Provider } from "./index";

const flow = { provider: kind, account: account.optional(), id: z.string().regex(/^[a-f0-9]{32}$/) };
export const loginRequest = z.discriminatedUnion("action", [
    z.strictObject({ ...flow, action: z.literal("start"), service: service.optional() }),
    z.strictObject({ ...flow, action: z.literal("poll") }),
    z.strictObject({ ...flow, action: z.literal("cancel") }),
    z.strictObject({ ...flow, action: z.literal("logout") }),
    // What the provider's page showed: a code, or the whole callback address
    // some CLIs take instead. Printable ASCII only, one line.
    z.strictObject({ ...flow, action: z.literal("confirm"), code: z.string().trim().min(4).max(2048).regex(/^[\x21-\x7e]+$/) }),
]);
export type LoginRequest = z.infer<typeof loginRequest>;

/**
 * Where each CLI's sign-in page may live: its origin and path prefixes. A
 * link anywhere else is never shown, so a CLI's output can't send the admin
 * to a page of its choosing.
 */
const signInPages: Record<Provider, [origin: string, ...paths: string[]][]> = {
    "claude-code": [["https://claude.ai", "/oauth/authorize"]],
    codex: [["https://auth.openai.com", "/codex/device"]],
    opencode: [["https://github.com", "/login/device"], ["https://auth.openai.com", "/"]],
    pi: [["https://github.com", "/login/device"], ["https://auth.openai.com", "/"], ["https://accounts.google.com", "/o/oauth2/"]],
    "qwen-code": [["https://chat.qwen.ai", "/"], ["https://auth.qwen.ai", "/"]],
    "minimax-code": [["https://account.minimax.io", "/oauth-authorize"], ["https://account.minimaxi.com", "/oauth-authorize"]],
    antigravity: [["https://accounts.google.com", "/o/oauth2/"]],
    copilot: [["https://github.com", "/login/device"]],
};

export function validLink(provider: Provider, link: string) {
    try {
        const url = new URL(link);
        if (url.username || url.password || url.hash) return false;
        return signInPages[provider].some(([origin, ...paths]) =>
            url.origin === origin && paths.some(path => url.pathname.startsWith(path)));
    } catch { return false; }
}

export const loginResult = z.object({
    state: z.enum(["starting", "waiting", "checking", "connected", "cancelled", "failed", "signed_out", "busy"]),
    link: z.string().max(4096).optional(),
    deviceCode: z.string().regex(/^[A-Z0-9]{3,8}-[A-Z0-9]{3,8}$/).optional(),
    /** The page ends with a code (or callback address) to paste back: show the field for it. */
    paste: z.boolean().optional(),
});
export type LoginResult = z.infer<typeof loginResult>;
