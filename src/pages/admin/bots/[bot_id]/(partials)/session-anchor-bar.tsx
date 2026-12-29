import type { ReactNode } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Tag from "@moduletrace/twui/elements/Tag";
import SessionAnchorFrame from "./session-anchor-frame";

type Props = {
    icon: ReactNode;
    title: string;
    /**
     * What clicking the title does: opens the thing's own modal.
     */
    onOpen: () => void;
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
     * The quick actions, as small buttons at the far right.
     */
    children?: ReactNode;
};

/**
 * The row pinned under the conversation header for a session that belongs
 * to something (a routine, a hook, a task): what it is, where it stands and
 * the actions you reach for first. Plans pin below it (`SessionPlanBar`).
 */
export default function SessionAnchorBar({ icon, title, onOpen, status, tone = "gray", subtitle, children }: Props) {
    return (
        <SessionAnchorFrame>
            <Span className="shrink-0 text-ink-secondary">{icon}</Span>
            <Span className="flex min-w-0 flex-col">
                <Button
                    title={`Open ${title}`}
                    type="button"
                    variant="ghost"
                    color="text"
                    onClick={onOpen}
                    className="block w-full min-w-0 h-auto! px-0! py-0! text-left hover:bg-transparent! hover:underline"
                >
                    <Span className="block w-full truncate text-[13px] leading-5 font-bold text-ink">{title}</Span>
                </Button>
                {subtitle ? (
                    <Span className="truncate text-[12px] leading-4 text-ink-secondary">{subtitle}</Span>
                ) : null}
            </Span>
            {status ? (
                <Tag color={tone} className="shrink-0">
                    {status}
                </Tag>
            ) : null}
            <Row className="ml-auto shrink-0 flex-nowrap gap-1!">{children}</Row>
        </SessionAnchorFrame>
    );
}
