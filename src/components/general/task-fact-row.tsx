import type { ReactNode } from "react";
import Row from "@moduletrace/twui/layout/Row";
import { twMerge } from "tailwind-merge";
import Span from "@moduletrace/twui/layout/Span";

type Props = {
    label: string;
    /**
     * Takes the whole row where facts sit two to a row.
     */
    wide?: boolean;
    children: ReactNode;
};

/**
 * One fact about an opened task: a label, then its value.
 */
export default function TaskFactRow({ label, wide, children }: Props) {
    return (
        <Row className={twMerge("w-full min-w-0 gap-3! flex-nowrap items-center", wide && "sm:col-span-2")}>
            <Span className="w-24 shrink-0 text-[12px] leading-[18px] text-ink-secondary">{label}</Span>
            <Row className="grow min-w-0 gap-2! flex-nowrap items-center text-[13px] leading-[18px] text-ink">
                {children}
            </Row>
        </Row>
    );
}
