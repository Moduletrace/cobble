import type { ReactNode } from "react";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Tag from "@moduletrace/twui/elements/Tag";

type Props = {
    icon: ReactNode;
    title: string;
    /**
     * Where it stands (Paused, Doing...), as a tag beside the title.
     */
    status?: string;
    tone?: "gray" | "warning" | "success";
    /**
     * One line under the title: its timing, who has it, why it failed.
     */
    subtitle?: string;
    /**
     * The quick actions, as small buttons on the right.
     */
    children?: ReactNode;
};

/**
 * The row pinned under the conversation header for a session that belongs
 * to something (a routine, a hook, a task): what it is, where it stands and
 * the actions you reach for first. Plans pin below it (`SessionPlanBar`).
 */
export default function SessionAnchorBar({ icon, title, status, tone = "gray", subtitle, children }: Props) {
    return (
        <Row className="w-full shrink-0 flex-nowrap items-center gap-2! border-0 border-b border-solid border-hairline bg-surface px-3 py-2 md:px-6">
            <Span className="shrink-0 text-ink-secondary">{icon}</Span>
            <Span className="flex min-w-0 grow flex-col">
                <Span className="truncate text-[13px] leading-5 font-bold text-ink">{title}</Span>
                {subtitle ? (
                    <Span className="truncate text-[12px] leading-4 text-ink-secondary">{subtitle}</Span>
                ) : null}
            </Span>
            {status ? (
                <Tag color={tone} className="shrink-0">
                    {status}
                </Tag>
            ) : null}
            <Row className="shrink-0 flex-nowrap gap-1!">{children}</Row>
        </Row>
    );
}
