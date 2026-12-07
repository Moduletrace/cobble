import userAuth from "@/src/functions/backend/auth/user-auth";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";
import { z } from "zod";
import controlCustomContainer from "@/src/functions/backend/db/custom-containers/control-custom-container";
import logEvent from "@/src/functions/backend/logger";

const ControlContainerRequestSchema = z.object({
    container_id: z.coerce.number().int().positive(),
    action: z.enum(["start", "stop", "restart", "recreate", "delete"]),
});

/**
 * Starts, stops, restarts, recreates or deletes a custom container
 * (super admin).
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<{ done: true }>> = async ({ req, body }) => {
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

        const { container_id, action } = parseWithSchema({ schema: ControlContainerRequestSchema, data: body });
        const msg = await controlCustomContainer({ user_id: user.id, container_id, action });

        await logEvent({
            title: `Container ${action}`,
            category: "system",
            user_id: user.id,
            plain_text: `${user.email || user.username || `User #${user.id}`}: ${msg}`,
            metadata: { custom_container_id: container_id, action },
        }).catch(() => {});

        return { success: true, msg, singleRes: { done: true } };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
