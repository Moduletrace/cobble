import type { ReactNode } from "react";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { twMerge } from "tailwind-merge";

type Props = {
    label: string;
    active: boolean;
    /**
     * One line on what is in it, beside its action.
     */
    lead?: string;
    /**
     * What can be done with the whole tab, at the end of that line.
     */
    action?: ReactNode;
    children: ReactNode;
};

/**
 * What one tab of an opened task holds. It stays mounted while another tab
 * shows, so a note being typed is still there on the way back.
 */
export default function TaskTabPanel({ label, active, lead, action, children }: Props) {
    return (
        <Stack
            role="tabpanel"
            aria-label={label}
            hidden={!active}
            className={twMerge("w-full min-h-72 gap-3! items-stretch", !active && "hidden")}
        >
            {lead || action ? (
                <Row className="w-full min-h-7 gap-2! flex-nowrap items-center">
                    {lead ? (
                        <Span className="min-w-0 truncate text-[13px] leading-[18px] text-ink-secondary">{lead}</Span>
                    ) : null}
                    {action ? <Row className="ml-auto shrink-0 flex-nowrap">{action}</Row> : null}
                </Row>
            ) : null}
            {children}
        </Stack>
    );
}
