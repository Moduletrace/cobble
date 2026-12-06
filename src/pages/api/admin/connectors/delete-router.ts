import userAuth from "@/src/functions/backend/auth/user-auth";
import deleteConnectorRouter from "@/src/functions/backend/db/connector-routers/delete-connector-router";
import logEvent, { grabRequestIP } from "@/src/functions/backend/logger";
import { ConnectorRouterIdSchema } from "@/src/schemas/connector-schema";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Super admin: deletes a router and every grant of it. Its apps stay.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<{ router_id: number }>> = async ({ req, body }) => {
    try {
        if (req.method != "POST") throw new AppError(`Method not allowed`);

        const { user, user_types } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        if (isReadOnlyUser({ user_types: user_types || [] })) throw new AppError(`This user can only read records.`);

        const { router_id } = parseWithSchema({ schema: ConnectorRouterIdSchema, data: body });
        const router = await deleteConnectorRouter({ user_id: user.id, router_id });

        await logEvent({
            title: "Connector router deleted",
            category: "system",
            user_id: user.id,
            plain_text: `User #${user.id} deleted the router ${router.name} (#${router.id}).`,
            metadata: { router_id: router.id, connection_id: router.connection_id },
            ip_address: grabRequestIP(req),
        });

        return { success: true, msg: `Deleted ${router.name}.`, singleRes: { router_id: router.id } };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
