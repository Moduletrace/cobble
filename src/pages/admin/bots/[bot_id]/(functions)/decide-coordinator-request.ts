import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import type { CoordinatorRequestView } from "@/src/types";

type Params = {
    request_id: number;
    decision: "approve" | "reject";
};

/**
 * Approves or rejects a worker's request to the coordinator from its card,
 * returning it as it now stands.
 */
export default async function decideCoordinatorRequest({ request_id, decision }: Params) {
    return await fetchApi<{ request_id: number }, APIResponseObject<CoordinatorRequestView>>(
        `/api/admin/coordinator-requests/${decision}-request`,
        { method: "POST", body: { request_id } },
    );
}
