import type { ReactNode } from "react";
import Row from "@moduletrace/twui/layout/Row";

type Props = {
    children: ReactNode;
};

/**
 * The strip a pinned session row sits in: full width like the header above
 * it, with the hairline under it, so its actions sit at the far right.
 */
export default function SessionAnchorFrame({ children }: Props) {
    return (
        <Row className="w-full shrink-0 flex-nowrap items-center gap-2! border-0 border-b border-solid border-hairline bg-surface px-3 py-2 md:px-6">
            {children}
        </Row>
    );
}
