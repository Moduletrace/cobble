import userAuth from "@/src/functions/backend/auth/user-auth";
import grabBotProcess from "@/src/functions/backend/db/bot-processes/grab-bot-process";
import stopBotProcess from "@/src/functions/backend/db/bot-processes/stop-bot-process";
import { BotProcessIdRequestSchema } from "@/src/schemas/bot-schema";
import type { BotProcessOutput } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Stops one of the session user's background processes. The bot that
 * started it is told, with what it had printed by then (the process watcher
 * reports it like any that ends).
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<BotProcessOutput>> = async ({ req, body }) => {
    try {
        if (req.method != "POST") {
            throw new AppError(`Method not allowed`);
        }

        const { user, user_types } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        if (isReadOnlyUser({ user_types: user_types || [] })) {
            throw new AppError(`This user can only read records.`);
        }

        const { process_id } = parseWithSchema({ schema: BotProcessIdRequestSchema, data: body });
        const process = await grabBotProcess({ process_id, user_id: user.id });
        const stopped = await stopBotProcess({ process, stopped_by: "user" });

        return {
            success: true,
            singleRes: { process_id: Number(stopped.id), output: stopped.output || "" },
            msg: process.status == "running" ? `Stopped.` : `It had already ended.`,
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
