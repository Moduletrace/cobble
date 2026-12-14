import { Crown } from "lucide-react";
import Span from "@moduletrace/twui/layout/Span";
import useCoordinatorRequest from "../(hooks)/use-coordinator-request";
import coordinatorRequestStatusLabel from "../(utils)/coordinator-request-status-label";
import CoordinatorRequestCard from "./coordinator-request-card";
import RefCardShell from "./ref-card-shell";

type Props = {
    request_id: number;
};

/**
 * A worker's request to the coordinator (`coordinatorRequestRef`), shown in
 * the message as the card the super admin approves or rejects it from.
 * Anyone else it doesn't concern sees its number only.
 */
export default function CoordinatorRequestRefCard({ request_id }: Props) {
    const { view, loading, setView } = useCoordinatorRequest({ request_id });

    if (!view) {
        return <Span className="font-bold">{loading ? `request ${request_id}` : `request ${request_id} (not available)`}</Span>;
    }

    const status = coordinatorRequestStatusLabel({ view });
    const open = (view.status == "pending" && !view.expired) || view.status == "approved";

    return (
        <RefCardShell
            icon={<Crown size={14} aria-hidden />}
            title={`Request to the coordinator: ${view.title}`}
            status={status}
            tone={open ? "warning" : view.status == "done" ? "success" : "gray"}
            description={`${view.bot_name} asks the coordinator for something only it can do. Nothing happens until the super admin approves it, and then only what is written here.`}
        >
            <CoordinatorRequestCard view={view} onDecided={setView} />
        </RefCardShell>
    );
}
