import isSecureRequest from "@/src/utils/is-secure-request";

type Params = {
    req: Request;
};

/**
 * The address an MCP server sends the user back to after its sign-in: this
 * install as the browser reached it (a proxy's `X-Forwarded-Host` and
 * `-Proto` first), at the callback route.
 */
export default function mcpOAuthRedirectUrl({ req }: Params) {
    const host =
        req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
        req.headers.get("host") ||
        new URL(req.url).host;

    return `${isSecureRequest({ req }) ? "https" : "http"}://${host}/api/admin/mcps/oauth-callback`;
}
