import userAuth from "@/src/functions/backend/auth/user-auth";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";
import saveCustomContainer from "@/src/functions/backend/db/custom-containers/save-custom-container";
import logEvent from "@/src/functions/backend/logger";
import { SaveCustomContainerRequestSchema } from "@/src/schemas/custom-container-schema";

/**
 * Makes or changes a custom container (super admin). One whose
 * container must be made anew is set up in the background.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<{ id: number; provisioning: boolean }>> = async ({ req, body }) => {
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

        const { container_id, ...data } = parseWithSchema({ schema: SaveCustomContainerRequestSchema, data: body });
        const saved = await saveCustomContainer({ user_id: user.id, container_id, data });

        await logEvent({
            title: container_id ? `Container changed` : `Container added`,
            category: "system",
            user_id: user.id,
            plain_text: `${user.email || user.username || `User #${user.id}`} ${container_id ? "changed" : "added"} the container ${data.name} (${data.image}).`,
            metadata: { custom_container_id: saved.id },
        }).catch(() => {});

        return {
            success: true,
            msg: saved.provisioning ? `${data.name} is saved and being set up. Pulling a large image can take a few minutes.` : `${data.name} is saved.`,
            singleRes: saved,
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
