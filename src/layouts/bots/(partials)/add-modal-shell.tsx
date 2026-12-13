import type { ReactNode } from "react";
import Modal from "@moduletrace/twui/elements/Modal";
import H2 from "@moduletrace/twui/layout/H2";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import TopModalEscape from "@/src/components/general/top-modal-escape";
import { twMerge } from "tailwind-merge";

type Props = {
    open: boolean;
    setOpen: (open: boolean) => void;
    title: string;
    headerAction?: ReactNode;
    description?: string;
    /**
     * A picture beside the title, e.g. the app an account signs in to.
     */
    icon?: ReactNode;
    /**
     * A long form in sections (a container's, a service's) gets more room.
     */
    wide?: boolean;
    children: ReactNode;
};

/**
 * The frame every Add modal shares: a title, one line on what it does, the
 * content.
 */
export default function AddModalShell({ open, setOpen, title, headerAction, description, icon, wide, children }: Props) {
    return (
        <Modal
            open={open}
            setOpen={(next) => setOpen(typeof next == "function" ? next(open) : next)}
            className={twMerge("max-w-lg bg-paper p-6", wide && "max-w-2xl")}
        >
            {open ? <TopModalEscape onClose={() => setOpen(false)} /> : null}
            <Row className={twMerge("w-full items-center gap-3! flex-nowrap", headerAction && "pr-4")}>
                {icon}
                <Stack className="min-w-0 flex-1 gap-1! items-stretch">
                    <H2 className="text-lg! leading-6! tracking-normal! font-bold text-ink">{title}</H2>
                    {description ? (
                        <Span className="text-[13px] leading-[18px] text-ink-secondary">{description}</Span>
                    ) : null}
                </Stack>
                {headerAction}
            </Row>
            {children}
        </Modal>
    );
}