import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { twMerge } from "tailwind-merge";
import MarkdownText from "@/src/components/general/markdown-text";
import type { BotMemoryUpdateEdit } from "@/src/types";

const ScopeLabels: Record<BotMemoryUpdateEdit["scope"], string> = {
    user: "About you",
    workspace: "This bot, in this workspace",
    core: "This bot, for everyone and in every workspace",
};

type Props = {
    edit: BotMemoryUpdateEdit;
    busy: boolean;
    disabled: boolean;
    onUndo: () => void;
};

/**
 * One line a memory review saved: where it went, what it replaced, the
 * user's words it came from, and Undo.
 */
export default function MemoryUpdateRow({ edit, busy, disabled, onUndo }: Props) {
    return (
        <Row className="w-full gap-3! items-start flex-nowrap">
            <Stack className={twMerge("min-w-0 flex-1 gap-1! items-stretch", edit.undone && "opacity-60")}>
                <Span className="text-[11px] leading-4 text-ink-secondary">
                    {ScopeLabels[edit.scope]}
                    {edit.undone ? " - undone" : ""}
                </Span>
                <MarkdownText text={edit.text} />
                {edit.action == "replace" ? (
                    <Span className="text-[12px] leading-4 text-ink-secondary wrap-anywhere">Was: {edit.old}</Span>
                ) : null}
                <Span className="text-[12px] leading-4 text-ink-secondary wrap-anywhere">
                    You said: "{edit.quote}"
                </Span>
            </Stack>
            {edit.undone ? null : (
                <Button
                    title="Undo this change"
                    type="button"
                    variant="outlined"
                    color="gray"
                    size="smaller"
                    loading={busy}
                    disabled={disabled}
                    onClick={onUndo}
                >
                    Undo
                </Button>
            )}
        </Row>
    );
}
