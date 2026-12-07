import userAuth from "@/src/functions/backend/auth/user-auth";
import grabBots from "@/src/functions/backend/db/bots/grab-bots";
import assertUserReachesTask from "@/src/functions/backend/db/tasks/assert-user-reaches-task";
import { TaskIdRequestSchema } from "@/src/schemas/task-schema";
import type { TaskChatBot } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Who the user can chat with about a task that no one bot has: the bots
 * they chat with in its workspace (`grabBots`, so a member limited to some
 * bots there sees only those). Loaded when the picker opens.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<TaskChatBot>> = async ({ req, body }) => {
    try {
        if (req.method != "POST") {
            throw new AppError(`Method not allowed`);
        }

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        const { task_id } = parseWithSchema({ schema: TaskIdRequestSchema, data: body });
        const task = await assertUserReachesTask({ user_id: user.id, task_id });

        if (!task.workspace_id) {
            return { success: true, payload: [] };
        }

        const bots = await grabBots({ user_id: user.id, workspace_id: task.workspace_id });

        return {
            success: true,
            payload: bots
                .filter((bot) => bot.id)
                .map((bot) => ({
                    id: Number(bot.id),
                    name: bot.name || `Bot ${bot.id}`,
                    kind: bot.kind || null,
                    color: bot.color || null,
                    stone: bot.stone || null,
                    hue: bot.hue || null,
                    image_media_id: Number(bot.image_media_id) || null,
                    face: bot.face,
                    role: bot.role || null,
                })),
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
