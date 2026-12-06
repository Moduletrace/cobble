import userAuth from "@/src/functions/backend/auth/user-auth";
import logEvent, { grabRequestIP } from "@/src/functions/backend/logger";
import setWorkspaceUserBots, {
    type WorkspaceUserBots,
} from "@/src/functions/backend/db/workspaces/set-workspace-user-bots";
import { SetWorkspaceUserBotsRequestSchema } from "@/src/schemas/workspace-schema";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type {
    APIResponseObject,
    BunextAPIRouteHandler,
} from "@moduletrace/bunext/types";

/**
 * Sets which bots a member chats with in one workspace: every worker there,
 * or only the ones picked. Crew managers only, for members only
 * (`setWorkspaceUserBots` checks). Returns what was saved.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<WorkspaceUserBots>> = async ({ req, body }) => {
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

        const { workspace_id, user_id, limited, bot_ids } = parseWithSchema({
            schema: SetWorkspaceUserBotsRequestSchema,
            data: body,
        });

        const saved = await setWorkspaceUserBots({ actor_user_id: user.id, workspace_id, user_id, limited, bot_ids });

        await logEvent({
            title: saved.limited ? "Workspace bots limited" : "Workspace bots opened",
            category: "auth",
            user_id: user.id,
            plain_text: saved.limited
                ? `User #${user.id} limited user #${user_id} to ${saved.bot_ids.length} bot(s) in workspace #${workspace_id}.`
                : `User #${user.id} gave user #${user_id} every bot in workspace #${workspace_id}.`,
            metadata: { workspace_id, user_id, ...saved },
            ip_address: grabRequestIP(req),
        });

        return { success: true, msg: `Saved.`, singleRes: saved };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
