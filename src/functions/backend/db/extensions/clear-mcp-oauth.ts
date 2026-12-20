import { changeMcpOAuthState } from "@/src/harness/mcp/mcp-oauth-state";

type Params = {
    mcp_server_id: number;
};

/**
 * Forgets an MCP server's sign-in (client registration and tokens), so it
 * reads as signed out.
 */
export default async function clearMcpOAuth({ mcp_server_id }: Params) {
    await changeMcpOAuthState({ mcp_server_id, change: () => ({}) });
}
