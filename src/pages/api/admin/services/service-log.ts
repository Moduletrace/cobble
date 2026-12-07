import userAuth from "@/src/functions/backend/auth/user-auth";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";
import assertCrewManager from "@/src/functions/backend/db/access/assert-crew-manager";
import readServiceLog from "@/src/functions/backend/db/services/read-service-log";
import { ServiceIdRequestSchema } from "@/src/schemas/service-schema";

/**
 * `GET ?service_id=`: the end of a service's log, for crew managers.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<{ log: string }>> = async ({ req, query }) => {
    try {
        if (req.method != "GET") {
            throw new AppError(`Method not allowed`);
        }

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        await assertCrewManager({ user_id: user.id });

        const { service_id } = parseWithSchema({ schema: ServiceIdRequestSchema, data: query });
        const { log } = await readServiceLog({ service_id });

        return { success: true, singleRes: { log } };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
