import userAuth from "@/src/functions/backend/auth/user-auth";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";
import { z } from "zod";
import controlService from "@/src/functions/backend/db/services/control-service";
import logEvent from "@/src/functions/backend/logger";
import type { ServiceView } from "@/src/types";

const ControlServiceRequestSchema = z.object({
    service_id: z.coerce.number().int().positive(),
    action: z.enum(["restart", "stop", "start", "delete"]),
});

/**
 * Restarts, stops, starts or deletes a service, as someone who may
 * manage it.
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

        const { service_id, action } = parseWithSchema({ schema: ControlServiceRequestSchema, data: body });
        const service = await controlService({ user_id: user.id, service_id, action });

        await logEvent({
            title: `Service ${action == "stop" ? "stopped" : action == "start" ? "started" : action == "delete" ? "deleted" : "restarted"}`,
            category: "system",
            user_id: user.id,
            plain_text: `${user.email || user.username || `User #${user.id}`}: ${action} ${service.name} on ${service.computer_name}.`,
            metadata: { service_id: service.id, computer_id: service.computer_id },
        }).catch(() => {});

        const msg =
            action == "delete"
                ? `${service.name} was stopped and deleted.`
                : action == "stop"
                  ? `${service.name} is stopped.`
                  : service.status == "failed"
                    ? `It didn't start: ${service.last_error || "unknown error"}`
                    : `${service.name} is ${action == "start" ? "started" : "restarted"}.`;

        return { success: true, msg, singleRes: service };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
