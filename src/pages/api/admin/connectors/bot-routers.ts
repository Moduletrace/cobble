import userAuth from "@/src/functions/backend/auth/user-auth";
import grabUserBot from "@/src/functions/backend/db/bots/grab-user-bot";
import grabAttachableConnectorRouters from "@/src/functions/backend/db/connector-routers/grab-attachable-connector-routers";
import grabBotConnectorRouters from "@/src/functions/backend/db/connector-routers/grab-bot-connector-routers";
import type { BotConnectorRouterEntry, ConnectorRouterRecord } from "@/src/types";
import AppError from "@/src/utils/app-error";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

type Payload = {
    /**
     * The routers reaching the bot here for this user.
     */
    routers: BotConnectorRouterEntry[];
    /**
     * With `connection_id`: that connection's routers they could still add.
     */
    attachable: ConnectorRouterRecord[];
};

/**
 * A conversation's routers for the composer's Connectors section, and, for
 * its Add modal, the ones of a connection that could still be added.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<Payload>> = async ({ req }) => {
    try {
        if (req.method != "GET") throw new AppError(`Method not allowed`);

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        const params = new URL(req.url).searchParams;
        const bot_id = Number(params.get("bot_id")) || 0;
        const workspace_id = Number(params.get("workspace_id")) || null;
        const connection_id = Number(params.get("connection_id")) || 0;

        if (!bot_id) throw new AppError(`Nothing to read.`);

        if (!(await grabUserBot({ user_id: user.id, bot_id }))) throw new AppError(`You can't reach that bot.`);

        const [routers, attachable] = await Promise.all([
            connection_id ? Promise.resolve([]) : grabBotConnectorRouters({ user_id: user.id, bot_id, workspace_id }),
            connection_id
                ? grabAttachableConnectorRouters({ user_id: user.id, bot_id, workspace_id, connection_id })
                : Promise.resolve([]),
        ]);

        return { success: true, singleRes: { routers, attachable } };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
