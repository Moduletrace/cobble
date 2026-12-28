import { useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Span from "@moduletrace/twui/layout/Span";
import { Brain } from "lucide-react";
import MemoryUpdateModal from "./memory-update-modal";

type Props = {
    memory_update_id: number;
};

/**
 * Under the bot message a memory review ends on: the app saved something
 * the user said to the bot's memory once the conversation went quiet.
 * Opens what it saved, each change with its Undo.
 */
export default function MessageMemoryChip({ memory_update_id }: Props) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button
                type="button"
                variant="ghost"
                title="See what was remembered"
                onClick={() => setOpen(true)}
                className="inline-flex h-6 max-w-full gap-1.5! flex-nowrap items-center px-1.5! py-0! align-middle rounded-default-xs border-0 bg-sunken hover:bg-sunken text-ink dark:bg-sunken dark:hover:bg-sunken dark:text-ink [&_.twui-button-content-wrapper]:min-w-0"
            >
                <Brain size={13} aria-hidden className="shrink-0" />
                <Span className="min-w-0 truncate text-[13px] font-bold leading-4 whitespace-nowrap">
                    Memory updated
                </Span>
            </Button>
            <MemoryUpdateModal memory_update_id={memory_update_id} open={open} onClose={() => setOpen(false)} />
        </>
    );
}
