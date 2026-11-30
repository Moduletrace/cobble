import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import MarkdownText from "./markdown-text";

type Props = {
    label: string;
    text: string;
    /**
     * Long text (a hook's brief): kept to a box that scrolls.
     */
    boxed?: boolean;
};

/**
 * Markdown about a hook under its label (what a call's run answered, the
 * hook's brief), rendered like a chat message (raw HTML never).
 */
export default function HookCallAnswer({ label, text, boxed }: Props) {
    return (
        <Stack className="w-full gap-0.5! items-stretch">
            <Span className="text-[11px] leading-4 text-ink-secondary">{label}</Span>
            <MarkdownText text={text} boxed={boxed} />
        </Stack>
    );
}
