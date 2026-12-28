import { auth } from "@modelcontextprotocol/sdk/client/auth.js";
import mcpOAuthProvider from "@/src/harness/mcp/mcp-oauth-provider";
import { changeMcpOAuthState } from "@/src/harness/mcp/mcp-oauth-state";
import AppError from "@/src/utils/app-error";
import fillTemplate from "@/src/utils/fill-template";
import mcpOAuthStartError from "@/src/utils/mcp-oauth-start-error";
import grabMcpServer from "./grab-mcp-server";
import grabRunEnvs from "./grab-run-envs";

type Params = {
    mcp_server_id: number | string;
    /**
     * The callback the server sends the user back to (`mcpOAuthRedirectUrl`).
     */
    redirect_url: string;
};

/**
 * Starts an OAuth sign-in to an MCP server: finds its authorization
 * server, registers this install with it and returns the page to send the
 * user to. Starts from nothing, so signing in again replaces the old
 * sign-in.
 */
export default async function startMcpOAuth({ mcp_server_id, redirect_url }: Params) {
    const server = await grabMcpServer({ mcp_server_id });

    if (server.transport != "remote" || server.auth_scheme != "oauth") {
        throw new AppError(`Set that server's authorization to OAuth sign-in and save it first.`);
    }

    await changeMcpOAuthState({ mcp_server_id: server.id, change: () => ({}) });

    let authorization_url: URL | undefined;

    const provider = await mcpOAuthProvider({
        mcp_server_id: server.id,
        redirect_url,
        on_redirect: (url) => {
            authorization_url = url;
        },
    });

    const result = await auth(provider, {
        serverUrl: fillTemplate({ template: server.url, envs: await grabRunEnvs() }),
    }).catch((error: unknown) => {
        throw new AppError(mcpOAuthStartError({ error, redirect_url }));
    });

    if (result != "REDIRECT" || !authorization_url) {
        throw new AppError(`The server didn't ask for a sign-in.`);
    }

    return { authorization_url: authorization_url.toString() };
}
