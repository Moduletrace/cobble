import type { CoordinatorRequestView, ExtensionProposalDetail } from "@/src/types";

type Params = {
    view: CoordinatorRequestView;
};

/**
 * What the app knows about a request to the coordinator, as the card's
 * rows: who asked, for whom, where, and the computer it names.
 */
export default function coordinatorRequestFacts({ view }: Params): ExtensionProposalDetail[] {
    return [
        { label: "Asked by", value: `${view.bot_name} (bot ${view.bot_id})` },
        { label: "Working for", value: view.user_name },
        { label: "Where", value: view.workspace_name ? `Workspace ${view.workspace_name}` : "Its own chat" },
        ...(view.computer_name ? [{ label: "Computer", value: view.computer_name }] : []),
    ];
}
