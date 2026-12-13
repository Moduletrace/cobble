import { Check } from "lucide-react";
import Button from "@moduletrace/twui/layout/Button";
import Span from "@moduletrace/twui/layout/Span";
import { twMerge } from "tailwind-merge";
import { ProviderIcon } from "@/src/components/general/provider-icon";

type Props = {
    id: string;
    title: string;
    kind?: string;
    selected: boolean;
    highlighted: boolean;
    onChoose: () => void;
};

/**
 * One provider in the picker's list: its brand mark, its name and a check
 * when it is the current choice.
 */
export default function ProviderPickerOption({ id, title, kind, selected, highlighted, onChoose }: Props) {
    return (
        <Button type="button" title={title} variant="ghost" color="text" id={id} role="option"
            tabIndex={-1} aria-selected={selected}
            onMouseDown={(event) => event.preventDefault()} onClick={onChoose}
            buttonContentProps={{ className: "w-full min-w-0 gap-3 whitespace-normal" }}
            className={twMerge("min-h-10 w-full shrink-0 px-3! py-2! text-left hover:bg-sunken!", highlighted && "bg-sunken!")}>
            <ProviderIcon kind={kind} />
            <Span className="min-w-0 wrap-anywhere">{title}</Span>
            {selected && <Check size={16} className="ml-auto shrink-0 text-primary" aria-hidden />}
        </Button>
    );
}
