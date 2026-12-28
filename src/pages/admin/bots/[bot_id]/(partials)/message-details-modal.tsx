import { lazy, Suspense, useState } from "react";
import Divider from "@moduletrace/twui/layout/Divider";
import Modal from "@moduletrace/twui/elements/Modal";
import H2 from "@moduletrace/twui/layout/H2";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { Info } from "lucide-react";
import useMessageDetails from "../(hooks)/use-message-details";
import useMessageTrace from "../(hooks)/use-message-trace";
import CopyMessageDetailsButton from "./copy-message-details-button";
import MessageActionButton from "./message-action-button";

/**
 * The copy of the debug logs carries their markdown writer, so it loads as
 * its own chunk once a run's logs are there to copy.
 */
const MessageDetailsBody = lazy(() => import("./message-details-body"));
const CopyDebugLogsButton = lazy(() => import("./copy-debug-logs-button"));

type Props = {
    message_id: number;
    /**
     * Its `tool_log`: what the run behind it did, shown in the modal and
     * passed along to the copied report.
     */
    tool_log?: string | null;
};

/**
 * The info button under a bot message, and the modal it opens: which
 * provider and model generated it, the run behind it, what its tools did,
 * and every model call with its tokens and cost, each call opening what its
 * turn did step by step (what it reasoned, every tool call with its
 * arguments and answer). The run's trace is read with the details, and
 * copies whole as the debug logs.
 */
export default function MessageDetailsModal({ message_id, tool_log }: Props) {
    const [open, set_open] = useState(false);
    const { details, loading, error } = useMessageDetails({ message_id, enabled: open });
    const trace = useMessageTrace({ message_id, enabled: open });

    return (
        <Modal
            target={
                <MessageActionButton title="Details" aria_label="How this message was generated">
                    <Info size={14} aria-hidden />
                </MessageActionButton>
            }
            targetWrapperProps={{ className: "shrink-0" }}
            open={open}
            setOpen={set_open}
            className="max-w-2xl bg-paper p-6"
        >
            <Stack className="w-full gap-1! items-stretch">
                <H2 className="text-lg! leading-6! tracking-normal! font-bold text-ink">Message details</H2>
                <Span className="text-[13px] leading-[18px] text-ink-secondary">
                    How this answer was generated: the provider and model behind it, the settings they were called with
                    and what it spent. Open a call to see what its turn did step by step.
                </Span>
            </Stack>

            <Row className="mt-4 w-full gap-1! flex-nowrap items-center justify-end">
                {trace.jobs?.length ? (
                    <Suspense fallback={null}>
                        <CopyDebugLogsButton message_id={message_id} jobs={trace.jobs} />
                    </Suspense>
                ) : null}
                <CopyMessageDetailsButton message_id={message_id} />
            </Row>

            <Divider className="mt-3 w-full border-hairline dark:border-hairline" />

            <Stack className="mt-3 max-h-[60vh] w-full gap-0! items-stretch overflow-y-auto">
                {details ? (
                    <Suspense fallback={<Span>Loading details...</Span>}>
                        <MessageDetailsBody
                            message_id={message_id}
                            details={details}
                            tool_log={tool_log}
                            jobs={trace.jobs}
                            trace_loading={trace.loading}
                        />
                    </Suspense>
                ) : (
                    <Span className="text-[13px] leading-[18px] text-ink-secondary">
                        {loading || !error ? "Loading details..." : error}
                    </Span>
                )}
            </Stack>
        </Modal>
    );
}
