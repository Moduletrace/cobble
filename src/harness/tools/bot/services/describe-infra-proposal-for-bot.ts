import type { InfraProposalView } from "@/src/types";

/**
 * What a bot is told once its service or container proposal is up: that
 * nothing is saved yet, what the card shows, and who may confirm it.
 */
export default function describeInfraProposalForBot({ view }: { view: InfraProposalView }) {
    const what = `${view.action == "delete" ? "deleting" : view.action == "change" ? "a change to" : "a new"} ${view.kind} "${view.name}"`;
    const details = view.details.map((detail) => `${detail.label}: ${detail.value}`).join("\n");

    return `Proposal #${view.id} for ${what} is on a card under your message. Nothing is saved, started or deleted until ${
        view.can_confirm ? "the user confirms it" : `${view.confirmer} confirms it (this user can't)`
    }; you are told in chat when they decide. Don't write its ref yourself and don't do the same by hand meanwhile. The card shows:\n${details}`;
}
