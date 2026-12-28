import { useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Span from "@moduletrace/twui/layout/Span";
import { twMerge } from "tailwind-merge";
import { ChevronRight, SquareTerminal } from "lucide-react";
import type { BotProcessView } from "@/src/types";
import useNow from "../(hooks)/use-now";
import processRunTime from "../(utils)/process-run-time";
import BotProcessesModal from "./lazy-bot-processes-modal";

type Props = {
    processes: BotProcessView[];
    /**
     * Read the list again, after the user stopped one.
     */
    onChanged: () => void;
};

/**
 * What the bot has running in the background for the user, under the
 * conversation's header wherever it was started: its title and how long it
 * has been going (several: how many, their titles and the longest one's
 * time), opening the list with each one's output and Stop. Gone when
 * nothing runs (the report is in the conversation), though a list left open
 * stays until it's closed.
 */
export default function SessionProcessesBar({ processes, onChanged }: Props) {
    const [open, set_open] = useState(false);
    const running = processes.filter((process) => process.status == "running");
    const oldest = running[running.length - 1];
    const now = useNow({ active: Boolean(oldest) });
    const several = running.length > 1;

    return (
        <>
            {oldest ? (
                <Button
                    type="button"
                    variant="ghost"
                    color="gray"
                    title="Open the background processes"
                    onClick={() => set_open(true)}
                    className={twMerge(
                        "w-full shrink-0 justify-start gap-2! rounded-none! border-0 border-b border-solid border-hairline bg-surface px-3! py-2! text-left md:px-6!",
                        "[&_.twui-button-content-wrapper]:w-full [&_.twui-button-content-wrapper]:min-w-0 [&_.twui-button-content-wrapper]:justify-start",
                    )}
                >
                    <SquareTerminal size={14} aria-hidden className="shrink-0 text-ink-secondary" />
                    <Span
                        className={twMerge(
                            "text-[13px] leading-5 font-bold text-ink",
                            several ? "shrink-0 whitespace-nowrap" : "min-w-0 truncate",
                        )}
                    >
                        {several ? `${running.length} background processes` : oldest.title}
                    </Span>
                    {several ? (
                        <Span className="min-w-0 truncate text-[12px] leading-4 text-ink-secondary">
                            {running.map((process) => process.title).join(", ")}
                        </Span>
                    ) : null}
                    <Span className="grow shrink-0 text-[12px] leading-4 text-ink-secondary whitespace-nowrap">
                        {several ? "Longest" : "Running for"} {processRunTime({ process: oldest, now })}
                    </Span>
                    <ChevronRight size={14} aria-hidden className="shrink-0 text-ink-secondary" />
                </Button>
            ) : null}
            <BotProcessesModal processes={processes} open={open} onClose={() => set_open(false)} onChanged={onChanged} />
        </>
    );
}
