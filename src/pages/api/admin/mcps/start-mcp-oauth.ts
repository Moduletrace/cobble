import grabSuperAdminUser from "@/src/functions/backend/backups/grab-super-admin-user";
import startMcpOAuth from "@/src/functions/backend/db/extensions/start-mcp-oauth";
import { McpServerIdRequestSchema } from "@/src/schemas/extension-schema";
import AppError from "@/src/utils/app-error";
import mcpOAuthRedirectUrl from "@/src/utils/mcp-oauth-redirect-url";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type {
    APIResponseObject,
    BunextAPIRouteHandler,
} from "@moduletrace/bunext/types";

/**
 * Super admin only: starts the OAuth sign-in to a saved MCP server and
 * returns the page on the server's side to send the user to.
 */
export const handler: BunextAPIRouteHandler<
    APIResponseObject<{ authorization_url: string }>
> = async ({ req, body }) => {
    try {
        if (req.method != "POST") {
            throw new AppError(`Method not allowed`);
        }

        const user = await grabSuperAdminUser({ req });

        if (!user?.id) {
            throw new AppError(`Only a super admin can do that.`);
        }

        const { mcp_server_id } = parseWithSchema({ schema: McpServerIdRequestSchema, data: body });

        return {
            success: true,
            singleRes: await startMcpOAuth({ mcp_server_id, redirect_url: mcpOAuthRedirectUrl({ req }) }),
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
