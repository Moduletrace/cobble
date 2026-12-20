import grabSuperAdminUser from "@/src/functions/backend/backups/grab-super-admin-user";
import clearMcpOAuth from "@/src/functions/backend/db/extensions/clear-mcp-oauth";
import grabMcpsOverview from "@/src/functions/backend/db/extensions/grab-mcps-overview";
import { McpServerIdRequestSchema } from "@/src/schemas/extension-schema";
import type { McpServersOverviewPayload } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type {
    APIResponseObject,
    BunextAPIRouteHandler,
} from "@moduletrace/bunext/types";

/**
 * Super admin only: forgets an MCP server's OAuth sign-in.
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

        const { mcp_server_id } = parseWithSchema({ schema: McpServerIdRequestSchema, data: body });

        await clearMcpOAuth({ mcp_server_id: Number(mcp_server_id) });

        return {
            success: true,
            msg: `Signed out.`,
            singleRes: await grabMcpsOverview({ user_id: user.id }),
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
