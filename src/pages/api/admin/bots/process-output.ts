import userAuth from "@/src/functions/backend/auth/user-auth";
import grabBotProcess from "@/src/functions/backend/db/bot-processes/grab-bot-process";
import readBotProcess from "@/src/functions/backend/db/bot-processes/read-bot-process";
import { BotProcessIdRequestSchema } from "@/src/schemas/bot-schema";
import type { BotProcessOutput } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * The end of what one of the session user's background processes printed:
 * read on its computer while it runs, else what was kept when it ended.
 * Secrets are hidden either way.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<BotProcessOutput>> = async ({ req, body }) => {
    try {
        if (req.method != "POST") {
            throw new AppError(`Method not allowed`);
        }

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        const { process_id } = parseWithSchema({ schema: BotProcessIdRequestSchema, data: body });
        const process = await grabBotProcess({ process_id, user_id: user.id });
        const check = process.status == "running" ? await readBotProcess({ process }) : null;

        return {
            success: true,
            singleRes: { process_id: Number(process.id), output: check?.output || process.output || "" },
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
