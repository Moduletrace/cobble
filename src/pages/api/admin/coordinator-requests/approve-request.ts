import { z } from "zod";
import userAuth from "@/src/functions/backend/auth/user-auth";
import decideCoordinatorRequest from "@/src/functions/backend/db/coordinator-requests/decide-coordinator-request";
import logEvent, { grabRequestIP } from "@/src/functions/backend/logger";
import type { CoordinatorRequestView } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

const Schema = z.object({ request_id: z.coerce.number().int().positive() });

/**
 * Approves a worker's request to the coordinator from its card (the super
 * admin only). Returns the request as its card now shows it.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<CoordinatorRequestView>> = async ({ req, body }) => {
    try {
        if (req.method != "POST") {
            throw new AppError(`Method not allowed`);
        }

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        const { request_id } = parseWithSchema({ schema: Schema, data: body });
        const view = await decideCoordinatorRequest({ user_id: user.id, request_id, decision: "approve" });

        await logEvent({
            title: `Request to the coordinator approved`,
            category: "system",
            user_id: user.id,
            plain_text: `User #${user.id} approved request #${view.id} ("${view.title}") from bot #${view.bot_id}.`,
            metadata: { request_id: view.id, bot_id: view.bot_id, status: view.status },
            ip_address: grabRequestIP(req),
        });

        return { success: true, singleRes: view };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
