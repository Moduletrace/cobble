import userAuth from "@/src/functions/backend/auth/user-auth";
import grabBotProcessViews from "@/src/functions/backend/db/bot-processes/grab-bot-process-views";
import { BotProcessesRequestSchema } from "@/src/schemas/bot-schema";
import type { BotProcessView } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * The session user's background processes with a bot, running ones first:
 * only their own, whoever else uses the bot.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<BotProcessView>> = async ({ req, body }) => {
    try {
        if (req.method != "POST") {
            throw new AppError(`Method not allowed`);
        }

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        const { bot_id } = parseWithSchema({ schema: BotProcessesRequestSchema, data: body });

        return { success: true, payload: await grabBotProcessViews({ bot_id, user_id: user.id }) };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
