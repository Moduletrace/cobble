import Button from "@moduletrace/twui/layout/Button";
import { twMerge } from "tailwind-merge";

type Props = {
    title: string;
    value: string;
    /**
     * The status the task is at.
     */
    selected: boolean;
    disabled?: boolean;
    onPick: (status: string) => void;
};

/**
 * One status in the task modal's switch: the one it's at stands out, any
 * other moves the task there.
 */
export default function TaskStatusOption({ title, value, selected, disabled, onPick }: Props) {
    return (
        <Button
            title={selected ? `It is ${title.toLowerCase()}` : `Mark it ${title.toLowerCase()}`}
            type="button"
            variant="ghost"
            color="gray"
            size="small"
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => (selected ? undefined : onPick(value))}
            className={twMerge(
                "rounded-default-sm border border-solid border-transparent px-2.5! py-1! text-[12px]! leading-4! text-ink-secondary!",
                selected && "border-hairline-strong bg-paper! font-bold! text-ink! cursor-default",
            )}
        >
            {title}
        </Button>
    );
}
