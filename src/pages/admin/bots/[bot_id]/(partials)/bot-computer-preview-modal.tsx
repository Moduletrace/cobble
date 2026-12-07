import Modal from "@moduletrace/twui/elements/Modal";
import Button from "@moduletrace/twui/layout/Button";
import H2 from "@moduletrace/twui/layout/H2";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { AppWindow } from "lucide-react";
import ComputerViewFrame from "@/src/components/general/computer-view-frame";

type Props = {
    computer_id: number;
    name: string;
    onClose: () => void;
    /**
     * Opens the computer in its viewer, to use it.
     */
    onOpen: () => void;
};

/**
 * The bot panel's computer preview, large, over the page: the same screen to
 * watch, not the viewer, which its header's Open computer (like the card's
 * Open) leads to. The frame takes no pointer events, as in the panel, so
 * watching never clicks into the bot's work.
 */
export default function BotComputerPreviewModal({
    computer_id,
    name,
    onClose,
    onOpen,
}: Props) {
    return (
        <Modal
            open
            setOpen={(next_open) => {
                if (!next_open) onClose();
            }}
            className="max-w-[95vw]! w-[1400px] h-[90vh] p-0 bg-paper flex flex-col overflow-hidden"
        >
            <Row className="w-full gap-3! flex-nowrap items-center pl-5 pr-14 py-3 border-0 border-b border-solid border-hairline">
                <Stack className="min-w-0 gap-0! items-start">
                    <H2 className="text-base! leading-6! tracking-normal! font-bold text-ink truncate w-full">
                        {name}
                    </H2>
                    <Span className="text-[13px] leading-[18px] text-ink-secondary">
                        Preview. Open the computer to use it.
                    </Span>
                </Stack>
                <Button
                    type="button"
                    title={`Open ${name}`}
                    onClick={() => {
                        onClose();
                        onOpen();
                    }}
                    beforeIcon={<AppWindow size={14} aria-hidden />}
                    className="ml-auto shrink-0"
                >
                    Open computer
                </Button>
            </Row>
            <Stack className="relative grow w-full bg-sunken pointer-events-none">
                <ComputerViewFrame
                    computer_id={computer_id}
                    name={name}
                    mode="browser"
                />
            </Stack>
        </Modal>
    );
}
