import { z } from "zod";
import createInfraProposal from "@/src/functions/backend/db/infra-proposals/create-infra-proposal";
import grabInfraProposalView from "@/src/functions/backend/db/infra-proposals/grab-infra-proposal-view";
import type { InfraProposalKind } from "@/src/dict/infra-proposal-dict";
import infraProposalRef from "@/src/utils/infra-proposal-ref";
import type { HarnessTool } from "../../../types";
import describeInfraProposalForBot from "./describe-infra-proposal-for-bot";

type Params = {
    kind: InfraProposalKind;
    user_id: number | string;
    bot_id: number | string;
    session_id: number | string;
    workspace_id?: number | string | null;
    is_coordinator?: boolean;
    onPropose: (params: { ref: string }) => void;
};

type Args = { id: number; reason: string };

const Names: Record<InfraProposalKind, { name: string }> = {
    service: { name: "propose_delete_service" },
    container: { name: "propose_delete_container" },
};

/**
 * Lets a bot propose deleting a service (one that runs as it; the
 * coordinator: any) or a custom container (the coordinator), for the user
 * to confirm from a card. Nothing is deleted until they do.
 */
export default function proposeDeleteTool({ kind, user_id, bot_id, session_id, workspace_id, is_coordinator, onPropose }: Params): HarnessTool<Args> {
    const description =
        kind == "container"
            ? `Propose deleting a custom container (id from list_containers) for the super admin to confirm from a card: the container and its built image are removed, its volumes' folders stay on the data volume. Only when the user asked for it; to pause one, stop_container instead.`
            : `Propose deleting a service (id from list_services) for the user to confirm from a card: its process is stopped, its log deleted and it is gone from the list; its files stay. ${
                  is_coordinator ? "Any service." : "Only a service that runs as you."
              } Only when the user asked for it; to pause one, stop_service instead. ${
                  is_coordinator ? "One running as the main user only the super admin can confirm." : "Only an admin can confirm, so tell a member user that an admin has to."
              }`;

    return {
        name: Names[kind].name,
        description: `${description} Nothing is deleted until the card is confirmed, and you are told in chat when it is.`,
        schema: z.object({
            id: z.number().int().positive().describe(`The ${kind}'s id`),
            reason: z.string().trim().min(10, "Say why you propose it").max(2000).describe("Why it should go and what the user asked for, shown on the card as your words"),
        }),
        run: async ({ args }) => {
            const id = await createInfraProposal({
                kind,
                action: "delete",
                user_id,
                bot_id,
                session_id,
                workspace_id,
                target_id: args.id,
                data: {},
                reason: args.reason,
            });

            onPropose({ ref: infraProposalRef({ id }) });

            return describeInfraProposalForBot({ view: await grabInfraProposalView({ proposal_id: id, user_id }) });
        },
    };
}
