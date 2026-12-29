import Button from "@moduletrace/twui/layout/Button";
import { twMerge } from "tailwind-merge";

type Props = {
    title: string;
    active: boolean;
    onPick: () => void;
    /**
     * The one showing is filled like a primary button, for a row that splits
     * a busy page (the task modal's).
     */
    primary?: boolean;
    className?: string;
};

/**
 * One tab in the app's small segmented row: a ghost button that sits on the
 * sunken surface while it is the one showing (`primary`: filled in ink). The same tab the computer
 * viewer's modes use, so every segmented row in the app reads alike.
 */
export default function TabButton({ title, active, onPick, primary, className }: Props) {
    return (
        <Button
            type="button"
            title={title}
            role="tab"
            aria-selected={active}
            variant="ghost"
            color="text"
            onClick={onPick}
            className={twMerge(
                "px-3! py-1.5! text-[13px] leading-[18px] rounded-default transition-colors duration-[var(--m-fast)] focus-visible:ring-2 focus-visible:ring-ink",
                active
                    ? "bg-sunken dark:bg-sunken text-ink dark:text-ink font-bold"
                    : "text-ink-secondary dark:text-ink-secondary hover:text-ink hover:dark:text-ink hover:bg-sunken hover:dark:bg-sunken",
                active &&
                    primary &&
                    "bg-ink dark:bg-ink text-on-ink dark:text-on-ink hover:bg-ink hover:dark:bg-ink hover:text-on-ink hover:dark:text-on-ink",
                className,
            )}
        >
            {title}
        </Button>
    );
}