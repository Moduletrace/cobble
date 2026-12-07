import { useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { Eye, Maximize2 } from "lucide-react";
import ComputerViewFrame from "@/src/components/general/computer-view-frame";
import BotComputerPreviewModal from "./bot-computer-preview-modal";

type Props = {
    computer_id: number;
    name: string;
    /**
     * Opens the computer in the viewer, from the large preview's header.
     */
    onOpen: () => void;
};

/**
 * The bot's computer live and small, in its panel's Tools tab, so the user
 * sees what it is doing without leaving the conversation. The block is always
 * there, but the screen is a live stream: it is only shown once Preview is
 * clicked. The frame takes no pointer events, or the panel could not be
 * scrolled past it; a click shows the same preview large in a modal (its
 * header opens the viewer, to use the computer). While it is large the
 * small one lets its stream go, so only one runs.
 */
export default function BotComputerPreview({
    computer_id,
    name,
    onOpen,
}: Props) {
    const [previewing, setPreviewing] = useState(false);
    const [expanded, setExpanded] = useState(false);

    return (
        <Stack className="relative w-full h-[250px] mt-2 overflow-hidden rounded-default border border-solid border-hairline bg-sunken">
            {previewing ? (
                <>
                    {expanded ? null : (
                        <Stack className="absolute inset-0 pointer-events-none">
                            <ComputerViewFrame
                                computer_id={computer_id}
                                name={name}
                                mode="browser"
                            />
                        </Stack>
                    )}
                    <Button
                        type="button"
                        variant="ghost"
                        color="text"
                        title={`Show ${name}'s screen larger`}
                        aria-label={`Show ${name}'s screen larger`}
                        onClick={() => setExpanded(true)}
                        className="absolute inset-0 w-full h-full p-0! rounded-none! focus-visible:ring-2 focus-visible:ring-ink"
                        buttonContentProps={{
                            className: "absolute right-2 bottom-2",
                        }}
                    >
                        <Stack className="p-1.5 rounded-default bg-paper/90 border border-solid border-hairline text-ink-secondary">
                            <Maximize2 size={14} aria-hidden />
                        </Stack>
                    </Button>
                    {expanded ? (
                        <BotComputerPreviewModal
                            computer_id={computer_id}
                            name={name}
                            onClose={() => setExpanded(false)}
                            onOpen={onOpen}
                        />
                    ) : null}
                </>
            ) : (
                <Stack className="absolute inset-0 gap-2! items-center justify-center px-6">
                    <Span className="text-[13px] leading-[18px] text-ink-secondary text-center">
                        {`See ${name}'s screen without opening the viewer.`}
                    </Span>
                    <Button
                        type="button"
                        title={`Preview ${name}'s screen`}
                        onClick={() => setPreviewing(true)}
                        beforeIcon={<Eye size={14} aria-hidden />}
                    >
                        Preview
                    </Button>
                </Stack>
            )}
        </Stack>
    );
}
