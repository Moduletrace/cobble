import type { InfraProposalView } from "@/src/types";
import infraProposalTitle from "./infra-proposal-title";

type Params = {
    view: InfraProposalView;
};

/**
 * What the chat tells the bot once the user decided on its service or
 * container proposal, so it carries on knowing what happened.
 */
export default function infraProposalDecisionMessage({ view }: Params) {
    const title = infraProposalTitle({ view });

    if (view.status == "rejected") return `I rejected proposal #${view.id} (${title}). Nothing was changed.`;

    if (view.status == "failed") return `I confirmed proposal #${view.id} (${title}), but it failed. ${view.outcome}`;

    return `I confirmed proposal #${view.id} (${title}). ${view.outcome}`;
}
