import grabSuperAdminUser from "@/src/functions/backend/backups/grab-super-admin-user";
import finishMcpOAuth from "@/src/functions/backend/db/extensions/finish-mcp-oauth";
import logEvent, { grabRequestIP } from "@/src/functions/backend/logger";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Where an MCP server sends the user back after the OAuth sign-in (a GET
 * with the code and the `state` it started with). Only the super admin who
 * is signed in here finishes it; the answer is a redirect to the MCPs
 * settings page, which says how it went.
 */
export const handler: BunextAPIRouteHandler = async ({ req }) => {
    const done = (params: Record<string, string>) =>
        new Response(null, {
            status: 302,
            headers: {
                Location: `/admin/settings/mcps?${new URLSearchParams(params).toString()}`,
                "Cache-Control": "no-store",
            },
        });

    try {
        const user = await grabSuperAdminUser({ req });

        if (!user?.id) return done({ mcp_oauth_error: "Only a super admin can finish that sign-in." });

        const query = new URL(req.url).searchParams;
        const denied = query.get("error_description") || query.get("error");

        if (denied) return done({ mcp_oauth_error: `The server refused the sign-in: ${denied}`.slice(0, 300) });

        const state = query.get("state") || "";
        const code = query.get("code") || "";

        if (!state || !code) return done({ mcp_oauth_error: "The sign-in came back without a code." });

        const server = await finishMcpOAuth({ state, code });

        await logEvent({
            title: "MCP server signed in",
            category: "system",
            user_id: user.id,
            plain_text: `User #${user.id} signed in to the MCP server ${server.name} (#${server.id}) with OAuth.`,
            metadata: { mcp_server_id: server.id },
            ip_address: grabRequestIP(req),
        });

        return done({ mcp_oauth_ok: server.name });
    } catch (error: unknown) {
        return done({ mcp_oauth_error: safeErrorMessage({ error }).slice(0, 300) });
    }
};
