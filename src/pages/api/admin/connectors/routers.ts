import userAuth from "@/src/functions/backend/auth/user-auth";
import grabConnectorRouters from "@/src/functions/backend/db/connector-routers/grab-connector-routers";
import type { ConnectorRoutersPayload } from "@/src/types";
import AppError from "@/src/utils/app-error";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * One connection's routers, for its page's Routers tab, with the apps a
 * super admin may pick for one.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<ConnectorRoutersPayload>> = async ({ req }) => {
    try {
        if (req.method != "GET") throw new AppError(`Method not allowed`);

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        const connection_id = Number(new URL(req.url).searchParams.get("connection_id")) || 0;

        if (!connection_id) throw new AppError(`Which connection?`);

        return { success: true, singleRes: await grabConnectorRouters({ connection_id, user_id: user.id }) };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
