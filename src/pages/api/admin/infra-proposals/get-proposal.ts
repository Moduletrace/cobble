import { z } from "zod";
import userAuth from "@/src/functions/backend/auth/user-auth";
import grabInfraProposalView from "@/src/functions/backend/db/infra-proposals/grab-infra-proposal-view";
import type { InfraProposalView } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

const Schema = z.object({ proposal_id: z.coerce.number().int().positive() });

/**
 * `GET ?proposal_id=`: a service or container a bot proposed to the
 * session user, as its card shows it. Nobody else reads it.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<InfraProposalView>> = async ({ req, query }) => {
    try {
        if (req.method != "GET") {
            throw new AppError(`Method not allowed`);
        }

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        const { proposal_id } = parseWithSchema({ schema: Schema, data: query });

        return { success: true, singleRes: await grabInfraProposalView({ proposal_id, user_id: user.id }) };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
