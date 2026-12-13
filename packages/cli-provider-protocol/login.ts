import { z } from "zod";
import { account, kind, type Provider } from "./index";

const flow = { provider: kind, account: account.optional(), id: z.string().regex(/^[a-f0-9]{32}$/) };
export const loginRequest = z.discriminatedUnion("action", [
    z.strictObject({ ...flow, action: z.literal("start") }),
    z.strictObject({ ...flow, action: z.literal("poll") }),
    z.strictObject({ ...flow, action: z.literal("cancel") }),
    z.strictObject({ ...flow, action: z.literal("logout") }),
    z.strictObject({ ...flow, action: z.literal("confirm"), provider: z.literal("claude-code"),
        code: z.string().trim().min(4).max(1024).regex(/^[A-Za-z0-9._~+#=-]+$/) }),
]);
export type LoginRequest = z.infer<typeof loginRequest>;

export function validLink(provider: Provider, link: string) {
    try {
        const url = new URL(link);
        if (url.username || url.password || url.hash) return false;
        return provider === "claude-code"
            ? url.origin === "https://claude.ai" && url.pathname === "/oauth/authorize" && !!url.search
            : url.origin === "https://auth.openai.com" && url.pathname === "/codex/device";
    } catch { return false; }
}

export const loginResult = z.object({
    state: z.enum(["starting", "waiting", "checking", "connected", "cancelled", "failed", "signed_out", "busy"]),
    link: z.string().max(4096).optional(),
    deviceCode: z.string().regex(/^[A-Z0-9]{3,6}-[A-Z0-9]{3,6}$/).optional(),
});
export type LoginResult = z.infer<typeof loginResult>;
