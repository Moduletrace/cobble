import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import type { CallContextPart } from "@/src/types";
import callContextPartView from "../(utils)/call-context-part-view";
import CallContextPartBody from "./call-context-part-body";
import TraceMetaTag from "./trace-meta-tag";

type Props = {
    part: CallContextPart;
};

/**
 * One message in the conversation's card, ruled off from the one before it.
 */
export default function CallContextMessage({ part }: Props) {
    const view = callContextPartView({ part });

    return (
        <Stack className="w-full gap-2 items-stretch border-0 border-t border-solid border-hairline pt-3 pb-1 first:border-t-0 first:pt-0">
            <Row className="w-full gap-1.5 items-center justify-between flex-nowrap">
                <Span className="min-w-0 truncate text-[13px] font-bold leading-5 text-ink">{view.title}</Span>
                <TraceMetaTag>{`${view.chars.toLocaleString()} characters`}</TraceMetaTag>
            </Row>
            <CallContextPartBody role={part.role} view={view} />
        </Stack>
    );
}
