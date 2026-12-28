import { useContext } from "react";
import Button from "@moduletrace/twui/layout/Button";
import computerIcon from "@/src/utils/computer-icon";
import { BotComputersContext } from "../(data)/bot-computers-context";
import Span from "@moduletrace/twui/layout/Span";
import { twMerge } from "tailwind-merge";

type Props = {
    className?: string;
};

/**
 * Beside the composer's tools: opens the computer the bot is on in the
 * viewer. Nothing when it has none.
 */
export default function ComposerComputerButton({ className }: Props) {
    const { computers, openComputer } = useContext(BotComputersContext);

    const computer = computers[0];

    if (!computer?.id) return null;

    const title = `Open ${computer.name || `computer ${computer.id}`}`;
    const Icon = computerIcon({ connection: computer.connection });

    return (
        <Button
            title={title}
            aria-label={title}
            type="button"
            variant="ghost"
            color="gray"
            size="small"
            onClick={() =>
                openComputer({ computer_id: computer.id || 0 })
            }
            className={twMerge(
                "shrink-0 px-1.5! py-0.5! text-ink-secondary dark:text-ink-secondary hover:text-ink hover:dark:text-ink",
                className,
            )}
        >
            <Span className="text-[12px] leading-4 text-ink-secondary">
                Computer
            </Span>
            <Icon size={14} aria-hidden />
        </Button>
    );
}
