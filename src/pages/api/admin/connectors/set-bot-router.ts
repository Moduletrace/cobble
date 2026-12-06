import userAuth from "@/src/functions/backend/auth/user-auth";
import setBotConnectorRouter from "@/src/functions/backend/db/connector-routers/set-bot-connector-router";
import logEvent, { grabRequestIP } from "@/src/functions/backend/logger";
import { SetBotConnectorRouterRequestSchema } from "@/src/schemas/connector-schema";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Attaches a router to one bot for the user doing it: its apps reach their
 * runs there and nobody else's.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<{ router_id: number; attached: boolean }>> = async ({
    req,
    body,
}) => {
    try {
        if (req.method != "POST") throw new AppError(`Method not allowed`);

        const { user, user_types } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        if (isReadOnlyUser({ user_types: user_types || [] })) throw new AppError(`This user can only read records.`);

        const { bot_id, router_id, attached } = parseWithSchema({ schema: SetBotConnectorRouterRequestSchema, data: body });
        const { bot, router } = await setBotConnectorRouter({ user_id: user.id, bot_id, router_id, attached });

        await logEvent({
            title: attached ? "Connector router added to a bot" : "Connector router removed from a bot",
            category: "system",
            user_id: user.id,
            plain_text: `User #${user.id} ${attached ? "gave" : "took"} the router ${router.name} ${attached ? "to" : "from"} ${bot.name} (#${bot.id}), for their own runs.`,
            metadata: { bot_id: bot.id, router_id: router.id, attached },
            ip_address: grabRequestIP(req),
        });

        return {
            success: true,
            msg: attached ? `Added ${router.name} to your runs on ${bot.name}.` : `Removed ${router.name}.`,
            singleRes: { router_id: router.id, attached },
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
