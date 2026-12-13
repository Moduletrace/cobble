import userAuth from "@/src/functions/backend/auth/user-auth";
import grabUserBotSession from "@/src/functions/backend/db/bot-sessions/grab-user-bot-session";
import grabBotActiveChats from "@/src/functions/backend/db/bots-queue/grab-bot-active-chats";
import { BotSessionIdRequestSchema } from "@/src/schemas/bot-schema";
import type { BotActiveChat } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * The session user's other conversations with the bot of one of their own
 * sessions that have a run open right now (`grabBotActiveChats`), that
 * session left out: the end of a conversation lists where else the bot is
 * working.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<BotActiveChat>> = async ({ req, body }) => {
    try {
        if (req.method != "POST") {
            throw new AppError(`Method not allowed`);
        }

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        const { session_id } = parseWithSchema({ schema: BotSessionIdRequestSchema, data: body });
        const session = await grabUserBotSession({ session_id, user_id: user.id });

        if (!session?.id) {
            throw new AppError(`Session not found.`);
        }

        return {
            success: true,
            payload: await grabBotActiveChats({
                bot_id: Number(session.bot_id),
                user_id: user.id,
                exclude_session_id: session.id,
            }),
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
