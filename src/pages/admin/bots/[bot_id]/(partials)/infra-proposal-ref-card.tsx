import { Activity, Boxes } from "lucide-react";
import Span from "@moduletrace/twui/layout/Span";
import useInfraProposal from "../(hooks)/use-infra-proposal";
import infraProposalTitle from "../(utils)/infra-proposal-title";
import proposalStatusLabel from "../(utils)/proposal-status-label";
import InfraProposalCard from "./infra-proposal-card";
import RefCardShell from "./ref-card-shell";

type Props = {
    proposal_id: number;
};

/**
 * A service or container a bot proposed (`infraProposalRef`), shown in
 * the message as the card the user confirms or rejects it from. Anyone it
 * wasn't proposed to sees its number only.
 */
export default function InfraProposalRefCard({ proposal_id }: Props) {
    const { view, loading, setView } = useInfraProposal({ proposal_id });

    if (!view) {
        return <Span className="font-bold">{loading ? `proposal ${proposal_id}` : `proposal ${proposal_id} (not available)`}</Span>;
    }

    const status = proposalStatusLabel({ view });
    const open = view.status == "pending" && !view.expired;
    const Icon = view.kind == "container" ? Boxes : Activity;

    return (
        <RefCardShell
            icon={<Icon size={14} aria-hidden />}
            title={infraProposalTitle({ view })}
            status={status}
            tone={open ? "warning" : view.status == "confirmed" ? "success" : "gray"}
            description={`${status}. ${view.bot_name} proposed this; nothing is saved or started until you confirm. Everything above the bot's own words is read from what Confirm would save.`}
        >
            <InfraProposalCard view={view} onDecided={setView} />
        </RefCardShell>
    );
}
