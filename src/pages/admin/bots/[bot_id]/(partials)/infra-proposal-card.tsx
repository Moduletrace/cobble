import { useContext, useState } from "react";
import MarkdownText from "@/src/components/general/markdown-text";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { AppContext } from "@/src/pages/__root";
import type { InfraProposalView } from "@/src/types";
import decideInfraProposal from "../(functions)/decide-infra-proposal";
import sendBotMessage from "../(functions)/send-bot-message";
import infraProposalDecisionMessage from "../(utils)/infra-proposal-decision-message";
import infraProposalTitle from "../(utils)/infra-proposal-title";
import proposalExpiryLabel from "../(utils)/proposal-expiry-label";
import MessageDetailsHeading from "./message-details-heading";
import ProposalDetailRow from "./proposal-detail-row";

type Props = {
    view: InfraProposalView;
    onDecided: (view: InfraProposalView) => void;
};

/**
 * The confirm card for a service or container a bot proposed. Everything
 * above the bot's reason is read from what Confirm saves, every command
 * word for word. Only someone who could save it from Settings can confirm
 * it (an admin for a bot's own service, the super admin for a container
 * or one running as the main user). Deciding tells the bot in chat.
 */
export default function InfraProposalCard({ view, onDecided }: Props) {
    const { pageProps } = useContext(AppContext);
    const [busy, setBusy] = useState<"confirm" | "reject">();
    const [error, setError] = useState<string>();

    const open = view.status == "pending" && !view.expired;
    const title = infraProposalTitle({ view });

    const decide = async (decision: "confirm" | "reject") => {
        const question =
            decision == "reject"
                ? `Reject this proposal? Nothing will be changed.`
                : view.action == "delete"
                  ? view.kind == "container"
                      ? `${title}? The container and its built image are removed; its volumes' folders stay.`
                      : `${title}? Its process is stopped and its log deleted; its files stay.`
                  : view.kind == "container"
                  ? `${title}? ${view.action == "create" ? "Its image is pulled and it starts on Cobble's network." : "Its container is recreated if what it runs changed."}`
                  : `${title}? ${view.action == "create" ? "It starts at once and is kept running." : "It restarts if what it runs changed."}`;

        if (!window.confirm(question)) return;

        setBusy(decision);
        setError(undefined);

        const res = await decideInfraProposal({ proposal_id: view.id, decision }).catch(() => null);

        if (!res?.success || !res.singleRes) {
            setBusy(undefined);
            setError(res?.msg || `Couldn't ${decision} it.`);
            return;
        }

        onDecided(res.singleRes);

        await sendBotMessage({
            bot_id: Number(pageProps?.bot?.id) || 0,
            workspace_id: pageProps?.workspace?.id || null,
            text: infraProposalDecisionMessage({ view: res.singleRes }),
            media_ids: [],
        }).catch(() => null);

        setBusy(undefined);
    };

    return (
        <Stack className="w-full gap-0! items-stretch">
            <MessageDetailsHeading>What would be saved</MessageDetailsHeading>
            {view.details.map((detail) => (
                <ProposalDetailRow key={detail.label} {...detail} />
            ))}

            <MessageDetailsHeading>Why (written by the bot)</MessageDetailsHeading>
            <MarkdownText text={view.reason || ""} />

            {view.outcome ? <Span className="mt-4 text-[13px] leading-5 text-ink">{view.outcome}</Span> : null}

            {error ? <Span className="mt-2 text-[13px] leading-5 text-ink">{error}</Span> : null}

            {open && !view.can_confirm ? (
                <Span className="mt-4 text-[12px] leading-4 text-ink-secondary">{`Only ${view.confirmer} can confirm this.`}</Span>
            ) : null}

            {open ? (
                <Row className="mt-5 w-full gap-2! justify-end">
                    <Span className="grow text-[12px] leading-4 text-ink-secondary">{proposalExpiryLabel({ expires_at: view.expires_at })}</Span>
                    <Button
                        type="button"
                        variant="outlined"
                        color="gray"
                        size="small"
                        title={`Reject: nothing is changed`}
                        loading={busy == "reject"}
                        disabled={Boolean(busy)}
                        onClick={() => decide("reject")}
                    >
                        Reject
                    </Button>
                    <Button
                        type="button"
                        size="small"
                        title={title}
                        loading={busy == "confirm"}
                        disabled={Boolean(busy) || !view.can_confirm}
                        onClick={() => decide("confirm")}
                    >
                        {view.action == "delete" ? "Confirm delete" : "Confirm"}
                    </Button>
                </Row>
            ) : null}
        </Stack>
    );
}
