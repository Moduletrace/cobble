import type { InfraProposalView } from "@/src/types";

type Params = {
    view: Pick<InfraProposalView, "action" | "kind" | "name">;
};

/**
 * What a proposal does, e.g. `Add service API server` or `Change
 * container Postgres`.
 */
export default function infraProposalTitle({ view }: Params) {
    const verb = view.action == "delete" ? "Delete" : view.action == "change" ? "Change" : "Add";

    return `${verb} ${view.kind == "container" ? "container" : "service"} ${view.name}`;
}
