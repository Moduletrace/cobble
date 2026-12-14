import { z } from "zod";
import userAuth from "@/src/functions/backend/auth/user-auth";
import grabCoordinatorRequestView from "@/src/functions/backend/db/coordinator-requests/grab-coordinator-request-view";
import type { CoordinatorRequestView } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

const Schema = z.object({ request_id: z.coerce.number().int().positive() });

/**
 * `GET ?request_id=`: a worker's request to the coordinator, as its card
 * shows it, for the user it was made for or the super admin.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<CoordinatorRequestView>> = async ({ req, query }) => {
    try {
        if (req.method != "GET") {
            throw new AppError(`Method not allowed`);
        }

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        const { request_id } = parseWithSchema({ schema: Schema, data: query });

        return { success: true, singleRes: await grabCoordinatorRequestView({ request_id, user_id: user.id }) };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
