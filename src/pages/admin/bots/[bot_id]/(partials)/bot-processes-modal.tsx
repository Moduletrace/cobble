import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import type { BotProcessView } from "@/src/types";
import BotProcessCard from "./bot-process-card";

type Props = {
    processes: BotProcessView[];
    open: boolean;
    onClose: () => void;
    onChanged: () => void;
};

/**
 * A bot's background processes for the user: the running ones, each with
 * its output as it comes and a Stop, then the ones that just ended.
 */
export default function BotProcessesModal({ processes, open, onClose, onChanged }: Props) {
    return (
        <AddModalShell
            open={open}
            setOpen={(next) => {
                if (!next) onClose();
            }}
            title="Background processes"
            description="Long work the bot left running on a computer. It's told when one ends, or when you stop it."
            wide
        >
            {open ? (
                <Stack className="w-full gap-3! items-stretch">
                    {processes.map((process) => (
                        <BotProcessCard key={process.id} process={process} onChanged={onChanged} />
                    ))}
                    {processes.length ? null : (
                        <Span className="text-[13px] leading-5 text-ink-secondary">Nothing is running.</Span>
                    )}
                </Stack>
            ) : null}
        </AddModalShell>
    );
}
