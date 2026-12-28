import { lazy, Suspense, useMemo, useState } from "react";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import type { BotTraceJob, MessageDetails } from "@/src/types";
import formatTokens from "@/src/utils/format-tokens";
import relativeTime from "@/src/utils/relative-time";
import costLabel from "@/src/utils/cost-label";
import callTurnEntries from "../(utils)/call-turn-entries";
import messageDetailsFacts from "../(utils)/message-details-facts";
import MessageDetailRow from "./message-detail-row";
import MessageDetailsCallRow from "./message-details-call-row";
import MessageDetailsFailureRow from "./message-details-failure-row";
import MessageDetailsHeading from "./message-details-heading";
import MessageDetailsModelRow from "./message-details-model-row";
import MessageToolsRollup from "./message-tools-rollup";

/**
 * A call's modal carries the trace's rows, so it loads as its own chunk the
 * first time a call is opened rather than with the conversation.
 */
const MessageCallModal = lazy(() => import("./message-call-modal"));

type Props = {
    message_id: number;
    details: MessageDetails;
    /**
     * The message's `tool_log`: what its run did, tool by tool.
     */
    tool_log?: string | null;
    /**
     * The runs behind the message as the trace read them, once it has.
     */
    jobs?: BotTraceJob[];
    trace_loading: boolean;
};

/**
 * How a message was generated: the provider and model that answered and
 * what it spent, then the job that ran it, what its tools did, every model
 * it used, every call in order (each opening what its turn did) and every
 * call that failed, with why.
 */
export default function MessageDetailsBody({ message_id, details, tool_log, jobs, trace_loading }: Props) {
    const { totals, models, calls, failures, failed_calls, job } = details;
    const { providers, model_names, first_at, job_kind, job_took } = messageDetailsFacts({ details });
    const cached = calls.reduce((sum, call) => sum + call.cached_tokens, 0);
    const [open_call, set_open_call] = useState<number>();
    const entries = useMemo(() => (jobs ? callTurnEntries({ calls, jobs }) : {}), [calls, jobs]);
    const opened = open_call == undefined ? -1 : calls.findIndex((call) => call.id == open_call);
    const opened_call = calls[opened];

    return (
        <Stack className="w-full gap-0! items-stretch">
            {totals.calls || failed_calls ? null : (
                <Span className="mb-2 text-[13px] leading-[18px] text-ink-secondary">
                    No model calls were recorded for this message. It was written by the app itself (a stop, a
                    failure notice), or before usage was recorded.
                </Span>
            )}

            <MessageDetailRow label={providers.length > 1 ? "Providers" : "Provider"} value={providers.join(", ") || "-"} />
            <MessageDetailRow label={model_names.length > 1 ? "Models" : "Model"} value={model_names.join(", ") || "-"} />
            <MessageDetailRow
                label="Tokens"
                value={`${formatTokens({ tokens: totals.total_tokens })} (${totals.prompt_tokens.toLocaleString()} in including ${cached.toLocaleString()} cached and ${Math.max(0, totals.prompt_tokens - cached).toLocaleString()} uncached, ${totals.completion_tokens.toLocaleString()} out)`}
                title={`${totals.total_tokens.toLocaleString()} tokens`}
            />
            <MessageDetailRow label="Cost" value={costLabel({ cost: totals.cost })} />
            <MessageDetailRow label="Model calls" value={String(totals.calls)} />
            {failed_calls ? <MessageDetailRow label="Failed calls" value={String(failed_calls)} /> : null}
            {details.created_at ? (
                <MessageDetailRow
                    label="Written"
                    value={relativeTime({ at: details.created_at })}
                    title={new Date(details.created_at).toLocaleString()}
                />
            ) : null}

            {job ? (
                <>
                    <MessageDetailsHeading>Run</MessageDetailsHeading>
                    <MessageDetailRow label="Kind" value={job_kind || "-"} />
                    {job.title ? <MessageDetailRow label="Title" value={job.title} /> : null}
                    {job.status ? <MessageDetailRow label="Status" value={job.status} /> : null}
                    {job_took ? <MessageDetailRow label="Took" value={job_took} /> : null}
                    <MessageDetailRow label="Attempts" value={String(job.attempts || 1)} />
                    <MessageDetailRow label="Steps" value={String(job.steps)} />
                </>
            ) : null}

            <MessageToolsRollup tool_log={tool_log} />

            {models.length ? (
                <>
                    <MessageDetailsHeading>{models.length > 1 ? "Models used" : "Model used"}</MessageDetailsHeading>
                    {models.map((model) => (
                        <MessageDetailsModelRow
                            key={`${model.harness}:${model.provider_name}:${model.model_slug}`}
                            model={model}
                        />
                    ))}
                </>
            ) : null}

            {calls.length ? (
                <>
                    <MessageDetailsHeading>Calls in order (tokens in / out)</MessageDetailsHeading>
                    {calls.map((call, index) => (
                        <MessageDetailsCallRow
                            key={call.id}
                            call={call}
                            index={index}
                            first_at={first_at}
                            traced={Boolean(entries[call.id])}
                            onOpen={() => set_open_call(call.id)}
                        />
                    ))}
                    {totals.calls > calls.length ? (
                        <Span className="mt-1 text-[12px] leading-4 text-ink-secondary">
                            {`Showing the first ${calls.length} of ${totals.calls} calls. The totals count every one.`}
                        </Span>
                    ) : null}
                </>
            ) : null}

            {failures.length ? (
                <>
                    <MessageDetailsHeading>{failures.length > 1 ? "Failed calls" : "Failed call"}</MessageDetailsHeading>
                    {failures.map((failure, index) => (
                        <MessageDetailsFailureRow
                            key={failure.id}
                            failure={failure}
                            index={index}
                            first_at={first_at}
                        />
                    ))}
                    {failed_calls > failures.length ? (
                        <Span className="mt-1 text-[12px] leading-4 text-ink-secondary">
                            {`Showing the first ${failures.length} of ${failed_calls} failed calls.`}
                        </Span>
                    ) : null}
                </>
            ) : null}

            {opened_call ? (
                <Suspense fallback={null}>
                    <MessageCallModal
                        message_id={message_id}
                        call={opened_call}
                        index={opened}
                        first_at={first_at}
                        entries={entries[opened_call.id]}
                        trace_loading={trace_loading}
                        onClose={() => set_open_call(undefined)}
                    />
                </Suspense>
            ) : null}
        </Stack>
    );
}
