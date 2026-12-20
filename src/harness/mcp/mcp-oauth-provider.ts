import type { OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import { SiteData } from "@/src/data/site-data";
import { changeMcpOAuthState, readMcpOAuthState } from "./mcp-oauth-state";

type Params = {
    mcp_server_id: number;
    /**
     * The callback this install answers on. Left out for a run, which
     * uses the one the sign-in registered.
     */
    redirect_url?: string;
    /**
     * Where the sign-in sends the user. Left out for a run, which has no
     * one to send and so fails with a sign-in-needed error instead.
     */
    on_redirect?: (url: URL) => void;
};

/**
 * The MCP SDK's OAuth client for one server, kept in its row. A sign-in
 * (`on_redirect` given) registers the client, sends the user to the
 * server's page and later trades the code for tokens; a run only reads and
 * refreshes the tokens.
 */
export default async function mcpOAuthProvider({
    mcp_server_id,
    redirect_url,
    on_redirect,
}: Params): Promise<OAuthClientProvider> {
    const stored = await readMcpOAuthState({ mcp_server_id });
    const redirect = redirect_url || stored.redirect_url || "";

    return {
        get redirectUrl() {
            return redirect || undefined;
        },
        get clientMetadata() {
            return {
                client_name: SiteData["SiteName"],
                redirect_uris: redirect ? [redirect] : [],
                grant_types: ["authorization_code", "refresh_token"],
                response_types: ["code"],
                token_endpoint_auth_method: "none",
            };
        },
        async state() {
            const state = `${mcp_server_id}.${crypto.randomUUID()}`;

            await changeMcpOAuthState({ mcp_server_id, change: (prev) => ({ ...prev, state }) });

            return state;
        },
        async clientInformation() {
            return (await readMcpOAuthState({ mcp_server_id })).client_information;
        },
        async saveClientInformation(client_information) {
            await changeMcpOAuthState({
                mcp_server_id,
                change: (prev) => ({ ...prev, client_information, redirect_url: redirect || prev.redirect_url }),
            });
        },
        async tokens() {
            return (await readMcpOAuthState({ mcp_server_id })).tokens;
        },
        async saveTokens(tokens) {
            await changeMcpOAuthState({
                mcp_server_id,
                change: (prev) => ({
                    ...prev,
                    // A refresh may not repeat the refresh token: keep ours.
                    tokens: { ...tokens, refresh_token: tokens.refresh_token || prev.tokens?.refresh_token },
                    code_verifier: undefined,
                    state: undefined,
                }),
            });
        },
        redirectToAuthorization(url) {
            if (!on_redirect) {
                throw new Error(`This MCP server needs a sign-in. Open Settings, under MCPs, and sign in.`);
            }

            on_redirect(url);
        },
        async saveCodeVerifier(code_verifier) {
            await changeMcpOAuthState({ mcp_server_id, change: (prev) => ({ ...prev, code_verifier }) });
        },
        async codeVerifier() {
            const verifier = (await readMcpOAuthState({ mcp_server_id })).code_verifier;

            if (!verifier) throw new Error(`The sign-in wasn't started here. Start it again.`);

            return verifier;
        },
        async invalidateCredentials(scope) {
            await changeMcpOAuthState({
                mcp_server_id,
                change: (prev) =>
                    scope == "all"
                        ? {}
                        : {
                              ...prev,
                              ...(scope == "client" ? { client_information: undefined } : {}),
                              ...(scope == "tokens" ? { tokens: undefined } : {}),
                              ...(scope == "verifier" ? { code_verifier: undefined } : {}),
                          },
            });
        },
    };
}
