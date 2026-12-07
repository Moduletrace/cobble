import userAuth from "@/src/functions/backend/auth/user-auth";
import ensureTaskSession from "@/src/functions/backend/db/bot-sessions/ensure-task-session";
import grabChatBot from "@/src/functions/backend/db/bots/grab-chat-bot";
import assertUserReachesTask from "@/src/functions/backend/db/tasks/assert-user-reaches-task";
import grabWorkspaceBot from "@/src/functions/backend/db/workspaces/grab-workspace-bot";
import { OpenTaskChatRequestSchema } from "@/src/schemas/task-schema";
import AppError from "@/src/utils/app-error";
import conversationHref from "@/src/utils/conversation-href";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

type OpenTaskChat = {
    session_id: number;
    href: string;
};

/**
 * Opens the chat about one task: its thread with the task's bot (or, for a
 * workspace-wide task, the workspace bot the user picked), made the first
 * time, and the page to open it on. The user must reach the task and chat
 * with that bot where the task lives.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<OpenTaskChat>> = async ({ req, body }) => {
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

        const parsed = parseWithSchema({ schema: OpenTaskChatRequestSchema, data: body });
        const task = await assertUserReachesTask({ user_id: user.id, task_id: parsed.task_id });
        const workspace_id = Number(task.workspace_id) || null;
        const bot_id = Number(task.bot_id) || parsed.bot_id;

        if (!bot_id) {
            throw new AppError(`Pick a bot in the workspace to chat with about this task.`);
        }

        const reachable = workspace_id
            ? Boolean((await grabWorkspaceBot({ workspace_id, bot_id, user_id: user.id }))?.bot?.id)
            : Boolean((await grabChatBot({ bot_id, user_id: user.id }))?.id);

        if (!reachable) {
            throw new AppError(
                task.bot_id
                    ? `You don't chat with the bot that has this task.`
                    : `You don't chat with that bot in this workspace.`,
            );
        }

        const session_id = await ensureTaskSession({ task, user_id: user.id, bot_id });

        return {
            success: true,
            singleRes: { session_id, href: conversationHref({ bot_id, workspace_id, session_id }) },
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
