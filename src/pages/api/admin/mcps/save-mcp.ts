import grabSuperAdminUser from "@/src/functions/backend/backups/grab-super-admin-user";
import grabMcpsOverview from "@/src/functions/backend/db/extensions/grab-mcps-overview";
import saveMcpServer from "@/src/functions/backend/db/extensions/save-mcp-server";
import grabMcpServer from "@/src/functions/backend/db/extensions/grab-mcp-server";
import startMcpOAuth from "@/src/functions/backend/db/extensions/start-mcp-oauth";
import mcpOAuthRedirectUrl from "@/src/utils/mcp-oauth-redirect-url";
import syncMcpServer from "@/src/functions/backend/db/extensions/sync-mcp-server";
import { SaveMcpServerRequestSchema } from "@/src/schemas/extension-schema";
import logEvent, { grabRequestIP } from "@/src/functions/backend/logger";
import type { McpServersOverviewPayload } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type {
    APIResponseObject,
    BunextAPIRouteHandler,
} from "@moduletrace/bunext/types";

/**
 * Super admin only: adds or edits an MCP server, then lists its tools
 * (starting a stdio one after its setup) so bots can use them.
 */
export const handler: BunextAPIRouteHandler<
    APIResponseObject<McpServersOverviewPayload>
> = async ({ req, body }) => {
    try {
        if (req.method != "POST") {
            throw new AppError(`Method not allowed`);
        }

        const user = await grabSuperAdminUser({ req });

        if (!user?.id) {
            throw new AppError(`Only a super admin can do that.`);
        }

        const data = parseWithSchema({ schema: SaveMcpServerRequestSchema, data: body });
        const mcp_server_id = await saveMcpServer({ user_id: user.id, data });

        // An OAuth server that isn't signed in can't list tools yet: the
        // save starts its sign-in instead, for the form to open in a tab.
        const needs_sign_in =
            data.transport == "remote" &&
            data.auth_scheme == "oauth" &&
            !(await grabMcpServer({ mcp_server_id })).oauth_signed_in_at;
        const oauth = needs_sign_in
            ? await startMcpOAuth({ mcp_server_id, redirect_url: mcpOAuthRedirectUrl({ req }) }).catch(
                  (error: unknown) => ({ error: safeErrorMessage({ error }) }),
              )
            : null;
        const sync = data.enabled && !needs_sign_in ? await syncMcpServer({ mcp_server_id }) : null;

        await logEvent({
            title: data.mcp_server_id ? "MCP server changed" : "MCP server added",
            category: "system",
            user_id: user.id,
            plain_text: `User #${user.id} ${data.mcp_server_id ? "changed" : "added"} the MCP server ${data.name} (#${mcp_server_id}, ${data.transport}).`,
            metadata: { mcp_server_id, transport: data.transport },
            ip_address: grabRequestIP(req),
        });

        return {
            success: true,
            msg: oauth
                ? "authorization_url" in oauth
                    ? `Saved ${data.name}. Finish signing in in the new tab.`
                    : `Saved ${data.name}, but the sign-in didn't start: ${oauth.error}`
                : !sync
                  ? `Saved ${data.name}. It's off.`
                : sync.ok
                  ? `Saved ${data.name}: ${sync.tools.length} ${sync.tools.length == 1 ? "tool" : "tools"}.`
                  : `Saved ${data.name}, but it didn't connect.`,
            singleRes: {
                ...(await grabMcpsOverview({ user_id: user.id })),
                ...(oauth && "authorization_url" in oauth ? { oauth_authorization_url: oauth.authorization_url } : {}),
            },
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
