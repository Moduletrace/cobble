import { useState } from "react";
import Modal from "@moduletrace/twui/elements/Modal";
import Divider from "@moduletrace/twui/layout/Divider";
import H2 from "@moduletrace/twui/layout/H2";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import TabButton from "@/src/components/general/tab-button";
import TopModalEscape from "@/src/components/general/top-modal-escape";
import { AppData } from "@/src/data/app-data";
import type { BotTraceRow, MessageDetailsCall } from "@/src/types";
import costLabel from "@/src/utils/cost-label";
import describeCallSettings from "@/src/utils/describe-call-settings";
import formatDuration from "@/src/utils/format-duration";
import useCallContext from "../(hooks)/use-call-context";
import harnessLabel from "../(utils)/harness-label";
import CallContextTab from "./call-context-tab";
import MessageDetailRow from "./message-detail-row";
import MessageDetailsHeading from "./message-details-heading";
import TraceEntryRow from "./trace-entry-row";

type Tab = "details" | "context";

type Props = {
    message_id: number;
    call: MessageDetailsCall;
    index: number;
    first_at: number;
    /**
     * The traced step this call was (`callTurnEntries`): the turn, its tool
     * calls and the loop's events around it. Undefined when no turn matched.
     */
    entries?: BotTraceRow[];
    /**
     * While the run's trace is still being read.
     */
    trace_loading: boolean;
    onClose: () => void;
};

/**
 * One model call of a message, over its Details modal: the model, settings,
 * tokens and cost the row only hints at, then what that turn did (what the
 * model reasoned and answered, each tool it called with what it sent and
 * read back, and what the loop did around it). A second tab holds the
 * context the call was sent.
 */
export default function MessageCallModal({
    message_id,
    call,
    index,
    first_at,
    entries,
    trace_loading,
    onClose,
}: Props) {
    const [tab, set_tab] = useState<Tab>("details");
    const { context, error } = useCallContext({ message_id, call_id: call.id, enabled: tab == "context" });
    const model = call.model_name || call.model_slug || "Unknown model";
    const offset =
        call.created_at > first_at
            ? `+${formatDuration({ ms: call.created_at - first_at })}`
            : "start";
    const settings = call.settings
        ? describeCallSettings({
              settings: call.settings,
              harness: call.harness,
          })
        : [];

    return (
        <Modal
            open
            setOpen={(next) => {
                if (!next) onClose();
            }}
            className="max-w-2xl bg-paper p-6"
        >
            <TopModalEscape onClose={onClose} />
            <Stack className="w-full gap-1! items-stretch">
                <H2 className="text-lg! leading-6! tracking-normal! font-bold text-ink">{`Call #${index + 1}`}</H2>
                <Span className="text-[13px] leading-[18px] text-ink-secondary">
                    What this model call was sent, what it answered and what its
                    turn did.
                </Span>
            </Stack>

            <Divider className="mt-3 w-full border-hairline dark:border-hairline" />

            <Row role="tablist" aria-label="Call" className="mt-3 w-full gap-1! flex-nowrap items-center">
                <TabButton title="Details" active={tab == "details"} onPick={() => set_tab("details")} />
                <TabButton title="Context" active={tab == "context"} onPick={() => set_tab("context")} />
            </Row>

            <Stack key={tab} className="mt-3 max-h-[60vh] w-full gap-0! items-stretch overflow-y-auto">
                {tab == "context" ? (
                    <CallContextTab context={context} error={error} />
                ) : (
                    <>
                        <MessageDetailRow
                            label="Model"
                            value={
                                call.model_slug && call.model_slug != model
                                    ? `${model} (${call.model_slug})`
                                    : model
                            }
                        />
                        <MessageDetailRow
                            label="Provider"
                            value={call.provider_name || "-"}
                        />
                        <MessageDetailRow
                            label="For"
                            value={harnessLabel({ harness: call.harness })}
                        />
                        <MessageDetailRow
                            label="When"
                            value={offset}
                            title={new Date(call.created_at).toLocaleString()}
                        />
                        <MessageDetailRow
                            label="Tokens"
                            value={`${call.prompt_tokens.toLocaleString()} in${call.cached_tokens ? ` (${call.cached_tokens.toLocaleString()} cached)` : ""}, ${call.completion_tokens.toLocaleString()} out`}
                        />
                        <MessageDetailRow
                            label="Cost"
                            value={costLabel({ cost: call.cost })}
                        />
                        {settings.map(({ label, value }) => (
                            <MessageDetailRow key={label} label={label} value={value} />
                        ))}

                        <MessageDetailsHeading>
                            What this turn did
                        </MessageDetailsHeading>
                        {entries?.length ? (
                            <Stack className="mt-1 w-full gap-3! items-stretch">
                                {entries.map((entry) => (
                                    <TraceEntryRow key={entry.id} entry={entry} />
                                ))}
                            </Stack>
                        ) : (
                            <Span className="text-[13px] leading-[18px] text-ink-secondary">
                                {trace_loading
                                    ? "Reading the run..."
                                    : `No step was kept for this call. It wasn't one of the run's turns (an image reading, a session's title), or its logs were deleted after ${AppData.BotTraceKeepDays} days.`}
                            </Span>
                        )}
                    </>
                )}
            </Stack>
        </Modal>
    );
}
