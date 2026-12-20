import BunSQLite from "@moduletrace/bun-sqlite";
import type {
    OAuthClientInformationMixed,
    OAuthTokens,
} from "@modelcontextprotocol/sdk/shared/auth.js";
import { decrypt, encrypt } from "@/src/utils/crypt";

/**
 * What an OAuth sign-in to one MCP server keeps, stored encrypted in
 * `mcp_servers.oauth`.
 */
export type McpOAuthState = {
    client_information?: OAuthClientInformationMixed;
    tokens?: OAuthTokens;
    code_verifier?: string;
    /**
     * The `state` of the sign-in in flight, `<server id>.<random>`.
     */
    state?: string;
    /**
     * The callback the client was registered with.
     */
    redirect_url?: string;
};

type ReadParams = {
    mcp_server_id: number;
};

/**
 * The server's sign-in state, empty when it has none (or it can't be read,
 * which reads as signed out).
 */
export async function readMcpOAuthState({ mcp_server_id }: ReadParams): Promise<McpOAuthState> {
    const row = (
        await BunSQLite.sql<{ oauth: string | null }>({
            sql: `SELECT oauth FROM mcp_servers WHERE id = ?`,
            values: [mcp_server_id],
        })
    ).payload?.[0];

    if (!row?.oauth) return {};

    try {
        return JSON.parse(await decrypt(row.oauth)) as McpOAuthState;
    } catch {
        return {};
    }
}

type WriteParams = ReadParams & {
    /**
     * Applied to what's stored; return the new state.
     */
    change: (state: McpOAuthState) => McpOAuthState;
};

/**
 * Reads, changes and saves the sign-in state. `oauth_signed_in_at` follows
 * whether tokens are held.
 */
export async function changeMcpOAuthState({ mcp_server_id, change }: WriteParams) {
    const next = change(await readMcpOAuthState({ mcp_server_id }));
    const empty = !next.client_information && !next.tokens && !next.code_verifier && !next.state;

    await BunSQLite.sql({
        sql: `UPDATE mcp_servers SET oauth = ?, oauth_signed_in_at = ? WHERE id = ?`,
        values: [
            empty ? null : await encrypt(JSON.stringify(next)),
            next.tokens ? Date.now() : null,
            mcp_server_id,
        ],
    });
}
