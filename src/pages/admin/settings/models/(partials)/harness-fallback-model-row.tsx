import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import RowIconButton from "@/src/components/general/row-icon-button";

type Props = {
    name: string;
    provider_name: string;
    onRemove: () => void;
    /**
     * Move this backup earlier in the order it is tried. Absent: it is
     * already first.
     */
    onMoveUp?: () => void;
    /**
     * Move this backup later in the order it is tried. Absent: it is
     * already last.
     */
    onMoveDown?: () => void;
};

/**
 * One saved backup: the model and its provider, with the ways to move it
 * in the order the backups are tried and to take it off the list.
 */
export default function HarnessFallbackModelRow({ name, provider_name, onRemove, onMoveUp, onMoveDown }: Props) {
    return (
        <Row className="w-full gap-3! items-center justify-between rounded-default border border-solid border-hairline px-3 py-2">
            <Stack className="gap-0! min-w-0">
                <Span className="truncate text-sm text-ink">{name}</Span>
                <Span className="truncate text-xs text-ink-secondary">{provider_name}</Span>
            </Stack>
            <Row className="gap-1! items-center shrink-0">
                <RowIconButton
                    icon={ArrowUp}
                    title={`Move ${name} up`}
                    disabled={!onMoveUp}
                    onClick={onMoveUp}
                />
                <RowIconButton
                    icon={ArrowDown}
                    title={`Move ${name} down`}
                    disabled={!onMoveDown}
                    onClick={onMoveDown}
                />
                <RowIconButton icon={X} title={`Remove ${name}`} onClick={onRemove} />
            </Row>
        </Row>
    );
}