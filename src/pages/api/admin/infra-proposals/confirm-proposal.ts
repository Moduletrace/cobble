import { z } from "zod";
import userAuth from "@/src/functions/backend/auth/user-auth";
import decideInfraProposal from "@/src/functions/backend/db/infra-proposals/decide-infra-proposal";
import grabInfraProposalView from "@/src/functions/backend/db/infra-proposals/grab-infra-proposal-view";
import logEvent, { grabRequestIP } from "@/src/functions/backend/logger";
import type { InfraProposalView } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

const Schema = z.object({ proposal_id: z.coerce.number().int().positive() });

/**
 * Confirms a service or container a bot proposed to the session user,
 * which saves it as theirs (and starts it). Returns the proposal with its
 * outcome, which the card then tells the bot in chat.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<InfraProposalView>> = async ({ req, body }) => {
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

        const { proposal_id } = parseWithSchema({ schema: Schema, data: body });
        const proposal = await decideInfraProposal({ user_id: user.id, proposal_id, decision: "confirm" });
        const view = await grabInfraProposalView({ proposal_id, user_id: user.id });

        await logEvent({
            title: `${proposal.kind == "container" ? "Container" : "Service"} proposal ${view.status}`,
            category: "system",
            user_id: user.id,
            plain_text: `User #${user.id} confirmed proposal #${proposal.id} (${proposal.action} ${proposal.kind} "${proposal.name}") from bot #${proposal.bot_id}: ${view.outcome}`,
            metadata: { proposal_id: proposal.id, kind: proposal.kind, action: proposal.action, bot_id: proposal.bot_id, result_id: view.result_id },
            ip_address: grabRequestIP(req),
        });

        return { success: true, msg: view.outcome, singleRes: view };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
