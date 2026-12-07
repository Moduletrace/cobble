import userAuth from "@/src/functions/backend/auth/user-auth";
import AppError from "@/src/utils/app-error";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";
import assertCrewManager from "@/src/functions/backend/db/access/assert-crew-manager";
import grabServices from "@/src/functions/backend/db/services/grab-services";
import type { ServiceView } from "@/src/types";

/**
 * `GET`: every service on every computer (Settings > Services), for
 * crew managers. `?computer_id=` keeps one computer's.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<ServiceView>> = async ({ req, query }) => {
    try {
        if (req.method != "GET") {
            throw new AppError(`Method not allowed`);
        }

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        await assertCrewManager({ user_id: user.id });

        const computer_id = Number(query?.computer_id) || 0;
        const services = await grabServices(computer_id ? { computer_ids: [computer_id] } : {});

        
        return { success: true, payload: services };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
