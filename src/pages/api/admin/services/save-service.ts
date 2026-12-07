import userAuth from "@/src/functions/backend/auth/user-auth";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";
import saveService from "@/src/functions/backend/db/services/save-service";
import logEvent from "@/src/functions/backend/logger";
import { SaveServiceRequestSchema } from "@/src/schemas/service-schema";
import type { ServiceView } from "@/src/types";

/**
 * Makes or changes a service (crew managers; one running as the main
 * user, the super admin) and runs its computer's check at once.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<ServiceView>> = async ({ req, body }) => {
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

        const { service_id, ...data } = parseWithSchema({ schema: SaveServiceRequestSchema, data: body });
        const service = await saveService({ user_id: user.id, service_id, data });

        await logEvent({
            title: service_id ? `Service changed` : `Service added`,
            category: "system",
            user_id: user.id,
            plain_text: `${user.email || user.username || `User #${user.id}`} ${service_id ? "changed" : "added"} the service ${service.name} on ${service.computer_name}.`,
            metadata: { service_id: service.id, computer_id: service.computer_id },
        }).catch(() => {});

        return {
            success: true,
            msg: service.last_error && service.status == "failed" ? `Saved, but it isn't running: ${service.last_error}` : `${service.name} is saved.`,
            singleRes: service,
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
