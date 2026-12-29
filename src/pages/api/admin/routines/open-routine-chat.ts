import userAuth from "@/src/functions/backend/auth/user-auth";
import ensureRoutineThread from "@/src/functions/backend/db/bot-sessions/ensure-routine-thread";
import grabChatBot from "@/src/functions/backend/db/bots/grab-chat-bot";
import grabUserCronJob from "@/src/functions/backend/db/cron-jobs/grab-user-cron-job";
import grabWorkspaceBot from "@/src/functions/backend/db/workspaces/grab-workspace-bot";
import { CronJobIdRequestSchema } from "@/src/schemas/cron-job-schema";
import AppError from "@/src/utils/app-error";
import conversationHref from "@/src/utils/conversation-href";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

type OpenRoutineChat = {
    session_id: number;
    href: string;
};

/**
 * Opens the chat of one of the session user's routines: its thread with its
 * bot where it runs, made when no run has made one yet, and the page to open
 * it on. The user must still chat with that bot there.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<OpenRoutineChat>> = async ({ req, body }) => {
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

        const parsed = parseWithSchema({ schema: CronJobIdRequestSchema, data: body });
        const cron_job = await grabUserCronJob({ user_id: user.id, cron_job_id: parsed.cron_job_id });
        const bot_id = Number(cron_job.bot_id);
        const workspace_id = Number(cron_job.workspace_id) || null;

        const reachable = workspace_id
            ? Boolean((await grabWorkspaceBot({ workspace_id, bot_id, user_id: user.id }))?.bot?.id)
            : Boolean((await grabChatBot({ bot_id, user_id: user.id }))?.id);

        if (!reachable) {
            throw new AppError(`You don't chat with the bot that has this routine.`);
        }

        const session = await ensureRoutineThread({ cron_job });
        const session_id = Number(session.id);

        return {
            success: true,
            singleRes: { session_id, href: conversationHref({ bot_id, workspace_id, session_id }) },
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
