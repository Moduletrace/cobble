import userAuth from "@/src/functions/backend/auth/user-auth";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";
import assertContainerManager from "@/src/functions/backend/db/custom-containers/assert-container-manager";
import readCustomContainerLog from "@/src/functions/backend/db/custom-containers/read-custom-container-log";
import { CustomContainerIdRequestSchema } from "@/src/schemas/custom-container-schema";

/**
 * `GET ?container_id=`: the end of a custom container's log (super admin).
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

        await assertContainerManager({ user_id: user.id });

        const { container_id } = parseWithSchema({ schema: CustomContainerIdRequestSchema, data: query });
        const { log } = await readCustomContainerLog({ container_id });

        return { success: true, singleRes: { log } };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
