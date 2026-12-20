import userAuth from "@/src/functions/backend/auth/user-auth";
import grabUserBotHook from "@/src/functions/backend/db/bot-hooks/grab-user-bot-hook";
import AppError from "@/src/utils/app-error";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { BotHookWithNames } from "@/src/types";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * One of the session user's hooks, for the row pinned above the thread
 * its runs leave their messages in.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<BotHookWithNames>> = async ({ req }) => {
    try {
        if (req.method != "GET") throw new AppError(`Method not allowed`);

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        const hook_id = Number(new URL(req.url).searchParams.get("hook_id")) || 0;

        if (!hook_id) throw new AppError(`No hook given.`);

        return { success: true, singleRes: await grabUserBotHook({ user_id: user.id, hook_id }) };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
