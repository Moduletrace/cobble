import Button from "@moduletrace/twui/layout/Button";

type Props = {
    title: string;
    active: boolean;
    controls: string;
    onSelect: () => void;
};

/**
 * One of the picker's provider type tabs (API or CLI).
 */
export default function ProviderPickerTab({
    title,
    active,
    controls,
    onSelect,
}: Props) {
    return (
        <Button
            type="button"
            title={title}
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            aria-controls={controls}
            size="smaller"
            variant={active ? "normal" : "ghost"}
            color={active ? "primary" : "text"}
            onClick={onSelect}
            className="min-w-16 font-bold! focus-visible:ring-2 focus-visible:ring-ink"
        >
            {title}
        </Button>
    );
}
