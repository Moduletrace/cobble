import type { CoordinatorRequestView } from "@/src/types";

type Params = {
    view: Pick<CoordinatorRequestView, "status" | "expired">;
};

/**
 * Where a request to the coordinator stands, as its card's tag says it.
 */
export default function coordinatorRequestStatusLabel({ view }: Params) {
    if (view.status == "pending") return view.expired ? "Expired" : "Waiting for approval";

    if (view.status == "approved") return "With the coordinator";

    if (view.status == "done") return "Done";

    if (view.status == "refused") return "Refused by the coordinator";

    if (view.status == "rejected") return "Rejected";

    return "Failed";
}
