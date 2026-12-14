import { useState } from "react";
import MarkdownText from "@/src/components/general/markdown-text";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import type { CoordinatorRequestView } from "@/src/types";
import decideCoordinatorRequest from "../(functions)/decide-coordinator-request";
import coordinatorRequestFacts from "../(utils)/coordinator-request-facts";
import proposalExpiryLabel from "../(utils)/proposal-expiry-label";
import MessageDetailsHeading from "./message-details-heading";
import ProposalDetailRow from "./proposal-detail-row";

type Props = {
    view: CoordinatorRequestView;
    onDecided: (view: CoordinatorRequestView) => void;
};

/**
 * The approval card for a worker's request to the coordinator: the app's
 * facts (who asked, for whom, where), then the request and its reason in
 * the bot's words. Only the super admin approves or rejects it; the server
 * tells the bot either way, so the card posts nothing in the chat.
 */
export default function CoordinatorRequestCard({ view, onDecided }: Props) {
    const [busy, setBusy] = useState<"approve" | "reject">();
    const [error, setError] = useState<string>();

    const open = view.status == "pending" && !view.expired;

    const decide = async (decision: "approve" | "reject") => {
        const question =
            decision == "reject"
                ? `Reject this request? ${view.bot_name} is told, and nothing is done.`
                : `Approve this request? It goes to the coordinator as your message, and it does what the request says.`;

        if (!window.confirm(question)) return;

        setBusy(decision);
        setError(undefined);

        const res = await decideCoordinatorRequest({ request_id: view.id, decision }).catch(() => null);

        setBusy(undefined);

        if (!res?.success || !res.singleRes) {
            setError(res?.msg || `Couldn't ${decision} it.`);
            return;
        }

        onDecided(res.singleRes);
    };

    return (
        <Stack className="w-full gap-0! items-stretch">
            {coordinatorRequestFacts({ view }).map((detail) => (
                <ProposalDetailRow key={detail.label} {...detail} />
            ))}

            <MessageDetailsHeading>What it asks (written by the bot)</MessageDetailsHeading>
            <MarkdownText text={view.request} />

            <MessageDetailsHeading>Why (written by the bot)</MessageDetailsHeading>
            <MarkdownText text={view.reason} />

            {view.answer ? (
                <>
                    <MessageDetailsHeading>Outcome</MessageDetailsHeading>
                    <MarkdownText text={view.answer} />
                </>
            ) : null}

            {error ? <Span className="mt-2 text-[13px] leading-5 text-ink">{error}</Span> : null}

            {open && !view.can_decide ? (
                <Span className="mt-4 text-[12px] leading-4 text-ink-secondary">Only the super admin can approve this.</Span>
            ) : null}

            {open && view.can_decide ? (
                <Row className="mt-5 w-full gap-2! justify-end">
                    <Span className="grow text-[12px] leading-4 text-ink-secondary">{proposalExpiryLabel({ expires_at: view.expires_at })}</Span>
                    <Button
                        type="button"
                        variant="outlined"
                        color="gray"
                        size="small"
                        title="Reject: nothing is done"
                        loading={busy == "reject"}
                        disabled={Boolean(busy)}
                        onClick={() => decide("reject")}
                    >
                        Reject
                    </Button>
                    <Button
                        type="button"
                        size="small"
                        title="Approve: the coordinator does it"
                        loading={busy == "approve"}
                        disabled={Boolean(busy)}
                        onClick={() => decide("approve")}
                    >
                        Approve
                    </Button>
                </Row>
            ) : null}
        </Stack>
    );
}
