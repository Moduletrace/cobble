import { timingSafeEqual } from "node:crypto";
import { auth } from "@modelcontextprotocol/sdk/client/auth.js";
import mcpOAuthProvider from "@/src/harness/mcp/mcp-oauth-provider";
import { changeMcpOAuthState, readMcpOAuthState } from "@/src/harness/mcp/mcp-oauth-state";
import AppError from "@/src/utils/app-error";
import fillTemplate from "@/src/utils/fill-template";
import grabMcpServer from "./grab-mcp-server";
import grabRunEnvs from "./grab-run-envs";
import syncMcpServer from "./sync-mcp-server";

type Params = {
    /**
     * What the server sent back: the sign-in's `state` and its code.
     */
    state: string;
    code: string;
};

/**
 * Ends an OAuth sign-in: checks the state it started with, trades the code
 * for tokens and lists the server's tools. Returns the server.
 */
export default async function finishMcpOAuth({ state, code }: Params) {
    const mcp_server_id = Number(state.split(".")[0]);

    if (!Number.isInteger(mcp_server_id) || mcp_server_id <= 0) throw new AppError(`That sign-in isn't one we started.`);

    const stored = (await readMcpOAuthState({ mcp_server_id })).state || "";
    const a = Buffer.from(stored);
    const b = Buffer.from(state);

    if (!stored || a.length != b.length || !timingSafeEqual(a, b)) {
        throw new AppError(`That sign-in isn't one we started, or it was already used. Start it again.`);
    }

    const server = await grabMcpServer({ mcp_server_id });
    const provider = await mcpOAuthProvider({ mcp_server_id });

    try {
        const result = await auth(provider, {
            serverUrl: fillTemplate({ template: server.url, envs: await grabRunEnvs() }),
            authorizationCode: code,
        });

        if (result != "AUTHORIZED") throw new Error(`The server didn't accept the sign-in.`);
    } catch (error: unknown) {
        await changeMcpOAuthState({ mcp_server_id, change: (prev) => ({ ...prev, state: undefined, code_verifier: undefined }) });

        throw new AppError(`Couldn't finish the sign-in: ${error instanceof Error ? error.message : String(error)}`);
    }

    if (server.enabled) await syncMcpServer({ mcp_server_id });

    return server;
}
