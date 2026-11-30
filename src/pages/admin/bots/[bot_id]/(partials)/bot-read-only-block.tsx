import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import MarkdownText from "@/src/components/general/markdown-text";

type BotReadOnlyBlockProps = {
    title: string;
    content: string;
    /**
     * The box's height cap (a `max-h-*`), so a long memory scrolls.
     */
    className?: string;
};

/**
 * A block of a bot's own text (its instructions, a memory) its panel shows
 * a user read-only: markdown, rendered, never the raw text.
 */
export default function BotReadOnlyBlock({ title, content, className }: BotReadOnlyBlockProps) {
    return (
        <Stack className="w-full gap-1! items-stretch">
            <Span className="text-[12px] leading-4 text-ink-secondary">{title}</Span>
            {content.trim() ? (
                <MarkdownText text={content} boxed className={className} />
            ) : (
                <Span className="text-[13px] leading-5 text-ink-secondary">Nothing yet.</Span>
            )}
        </Stack>
    );
}
