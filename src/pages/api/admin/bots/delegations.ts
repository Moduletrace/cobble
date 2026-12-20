import userAuth from "@/src/functions/backend/auth/user-auth";
import grabSessionDelegations from "@/src/functions/backend/db/asks/grab-session-delegations";
import grabUserBotSession from "@/src/functions/backend/db/bot-sessions/grab-user-bot-session";
import { BotSessionIdRequestSchema } from "@/src/schemas/bot-schema";
import type { BotDelegation } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * The work one of the session user's own sessions handed to other bots that
 * is still open (`grabSessionDelegations`), for the end of the thread.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<BotDelegation>> = async ({ req, body }) => {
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
            payload: await grabSessionDelegations({ session_id: session.id, user_id: user.id }),
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
