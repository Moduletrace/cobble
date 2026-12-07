import userAuth from "@/src/functions/backend/auth/user-auth";
import AppError from "@/src/utils/app-error";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";
import assertContainerManager from "@/src/functions/backend/db/custom-containers/assert-container-manager";
import grabCustomContainers from "@/src/functions/backend/db/custom-containers/grab-custom-containers";
import type { CustomContainerView } from "@/src/types";

/**
 * `GET`: every custom container with its env (Settings > Containers),
 * for the super admin.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<CustomContainerView>> = async ({ req }) => {
    try {
        if (req.method != "GET") {
            throw new AppError(`Method not allowed`);
        }

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        await assertContainerManager({ user_id: user.id });

        return { success: true, payload: await grabCustomContainers() };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
