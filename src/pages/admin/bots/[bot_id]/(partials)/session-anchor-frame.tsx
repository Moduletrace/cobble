import type { ReactNode } from "react";
import Row from "@moduletrace/twui/layout/Row";

type Props = {
    children: ReactNode;
};

/**
 * The strip a pinned session row sits in: full width with the hairline under
 * it, its content held to a readable width so it never runs the whole
 * screen on a desktop.
 */
export default function SessionAnchorFrame({ children }: Props) {
    return (
        <Row className="w-full shrink-0 border-0 border-b border-solid border-hairline bg-surface px-3 md:px-6">
            <Row className="w-full max-w-2xl flex-nowrap items-center gap-2! py-2">{children}</Row>
        </Row>
    );
}
