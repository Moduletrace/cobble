import userAuth from "@/src/functions/backend/auth/user-auth";
import saveConnectorRouter from "@/src/functions/backend/db/connector-routers/save-connector-router";
import logEvent, { grabRequestIP } from "@/src/functions/backend/logger";
import { SaveConnectorRouterRequestSchema } from "@/src/schemas/connector-schema";
import type { ConnectorRouterRecord } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Super admin: makes a router on a connection, or changes its name, its
 * description, whether it is on and which apps it reaches.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<ConnectorRouterRecord>> = async ({ req, body }) => {
    try {
        if (req.method != "POST") throw new AppError(`Method not allowed`);

        const { user, user_types } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        if (isReadOnlyUser({ user_types: user_types || [] })) throw new AppError(`This user can only read records.`);

        const data = parseWithSchema({ schema: SaveConnectorRouterRequestSchema, data: body });
        const router = await saveConnectorRouter({ user_id: user.id, data });

        await logEvent({
            title: data.router_id ? "Connector router changed" : "Connector router made",
            category: "system",
            user_id: user.id,
            plain_text: `User #${user.id} ${data.router_id ? "changed" : "made"} the router ${router.name} (#${router.id}) with ${router.apps.length} apps.`,
            metadata: { router_id: router.id, connection_id: router.connection_id, apps: data.apps },
            ip_address: grabRequestIP(req),
        });

        return { success: true, msg: `Saved ${router.name}.`, singleRes: router };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
