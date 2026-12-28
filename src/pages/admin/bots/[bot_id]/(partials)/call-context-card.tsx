import type { ReactNode } from "react";
import Paper from "@moduletrace/twui/elements/Paper";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import TraceMetaTag from "./trace-meta-tag";

type Props = {
    title: string;
    chars: number;
    children: ReactNode;
};

/**
 * One layer of a call's context, in a card under a header strip: where it
 * ends shows even when its text holds headings and code itself.
 */
export default function CallContextCard({ title, chars, children }: Props) {
    return (
        <Paper className="w-full shrink-0 flex-col items-stretch gap-0! p-0! overflow-hidden rounded-default bg-surface dark:bg-surface border-hairline dark:border-hairline">
            <Row className="w-full gap-1.5 items-center justify-between flex-nowrap px-3 py-2 bg-sunken border-0 border-b border-solid border-hairline">
                <Span className="min-w-0 truncate text-sm font-bold leading-5 text-ink">{title}</Span>
                <TraceMetaTag>{`${chars.toLocaleString()} characters`}</TraceMetaTag>
            </Row>
            <Stack className="w-full gap-2 items-stretch px-3 py-3">{children}</Stack>
        </Paper>
    );
}
