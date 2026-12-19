import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";
import userAuth from "@/src/functions/backend/auth/user-auth";
import grabUserComputers from "@/src/functions/backend/db/computers/grab-user-computers";
import type { ComputerWithStatus } from "@/src/types";
import canManageCrew from "@/src/utils/rbac/can-manage-crew";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";

/** Only the names and ids for the conversation's Add computer picker. */
export const handler: BunextAPIRouteHandler<
    APIResponseObject<Pick<ComputerWithStatus, "id" | "name">>
> = async ({ req }) => {
    try {
        if (req.method != "GET") {
            return { success: false, msg: "Method not allowed" };
        }

        const { user, user_types } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: "Unauthorized", logoutUser: true };
        }

        if (!canManageCrew({ user_types }) || isReadOnlyUser({ user_types })) {
            return { success: false, msg: "Only an admin can assign computers." };
        }

        const computers = await grabUserComputers({ user_id: user.id });

        return {
            success: true,
            payload: computers.map(({ id, name }) => ({ id, name })),
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
