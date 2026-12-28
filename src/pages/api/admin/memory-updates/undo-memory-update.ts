import userAuth from "@/src/functions/backend/auth/user-auth";
import undoMemoryUpdate from "@/src/functions/backend/db/memory-review/undo-memory-update";
import { UndoMemoryUpdateSchema } from "@/src/schemas/memory-update-schema";
import type { BotMemoryUpdateView } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Takes back one change a memory review made from the user's own
 * conversation. Answers with the update as it now stands.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<BotMemoryUpdateView>> = async ({ req, body }) => {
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

        const { memory_update_id, index } = parseWithSchema({ schema: UndoMemoryUpdateSchema, data: body });

        return { success: true, singleRes: await undoMemoryUpdate({ memory_update_id, index, user_id: user.id }) };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
