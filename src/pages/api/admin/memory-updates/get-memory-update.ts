import userAuth from "@/src/functions/backend/auth/user-auth";
import grabMemoryUpdate from "@/src/functions/backend/db/memory-review/grab-memory-update";
import { GetMemoryUpdateSchema } from "@/src/schemas/memory-update-schema";
import type { BotMemoryUpdateView } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * `GET ?memory_update_id=`: what a memory review saved, for the user whose
 * conversation it was. Nobody else reads it.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<BotMemoryUpdateView>> = async ({ req, query }) => {
    try {
        if (req.method != "GET") {
            throw new AppError(`Method not allowed`);
        }

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        const { memory_update_id } = parseWithSchema({ schema: GetMemoryUpdateSchema, data: query });
        const { row, edits } = await grabMemoryUpdate({ memory_update_id, user_id: user.id });

        return { success: true, singleRes: { id: Number(row.id), edits } };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
