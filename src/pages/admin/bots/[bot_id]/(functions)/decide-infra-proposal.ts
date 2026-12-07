import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import type { InfraProposalView } from "@/src/types";

type Params = {
    proposal_id: number;
    decision: "confirm" | "reject";
};

/**
 * Confirms or rejects a service or container proposal from its card,
 * returning it as it now stands.
 */
export default async function decideInfraProposal({ proposal_id, decision }: Params) {
    return await fetchApi<{ proposal_id: number }, APIResponseObject<InfraProposalView>>(
        `/api/admin/infra-proposals/${decision}-proposal`,
        { method: "POST", body: { proposal_id } },
    );
}
