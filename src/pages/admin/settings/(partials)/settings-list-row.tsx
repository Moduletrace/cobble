import type { ReactNode } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Link from "@moduletrace/twui/layout/Link";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import Checkbox from "@moduletrace/twui/form/Checkbox";
import Tag from "@moduletrace/twui/elements/Tag";
import { twMerge } from "tailwind-merge";

type Props = {
    avatar: ReactNode;
    title: string;
    /**
     * Where the title links, for rows that open a page.
     */
    href?: string;
    /**
     * What clicking the title does, for rows that open a modal.
     */
    onOpen?: () => void;
    /**
     * A word beside the title, e.g. "Default" or "You".
     */
    badge?: string;
    /**
     * `error`: the badge is a fault (a runner that is down), drawn as an
     * outlined error tag instead of a quiet word.
     */
    badge_tone?: "error";
    /**
     * A mark right after the title, e.g. a workspace admin's shield.
     */
    title_icon?: ReactNode;
    subtitle?: string;
    /**
     * Whether it is picked, for a list whose rows can be picked for an
     * export. Giving `onSelected` is what shows the box.
     */
    selected?: boolean;
    onSelected?: (checked: boolean) => void;
    /**
     * Its actions, at the end of the row.
     */
    children?: ReactNode;
};

/**
 * One row of a settings list: an avatar, a title and one line about it,
 * then what can be done with it.
 */
export default function SettingsListRow({
    avatar,
    title,
    href,
    onOpen,
    badge,
    badge_tone,
    title_icon,
    subtitle,
    selected,
    onSelected,
    children,
}: Props) {
    const title_content = (
        <Span className="block text-sm font-bold leading-5 text-ink truncate w-full">
            {title}
            {title_icon ? <Span className="ml-1.5 inline-flex align-middle">{title_icon}</Span> : null}
            {badge && badge_tone == "error" ? (
                <Tag
                    color="error"
                    variant="outlined"
                    className={twMerge("ml-2 inline-flex align-middle", "px-1.5 py-0 text-[11px] font-bold leading-4")}
                >
                    {badge}
                </Tag>
            ) : badge ? (
                <Span className="ml-2 text-[11px] font-bold leading-4 text-ink-secondary">{badge}</Span>
            ) : null}
        </Span>
    );

    return (
        <Row className="w-full min-h-14 gap-3! flex-nowrap items-center px-3 py-2">
            {onSelected ? (
                <Checkbox
                    noLabel
                    title={`Pick ${title}`}
                    checked={!!selected}
                    /**
                     * The box's own root may not shrink: the title's
                     * `truncate` would squeeze it into the avatar.
                     */
                    wrapperWrapperProps={{ className: "shrink-0" }}
                    clickDispatchHandler={(checked) => onSelected(checked)}
                />
            ) : null}
            {avatar}
            <Stack className="grow min-w-0 gap-0!">
                {href ? (
                    <Link
                        href={href}
                        title={title}
                        className="block w-full min-w-0 border-0 leading-normal hover:opacity-100 hover:underline focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-default-sm"
                    >
                        {title_content}
                    </Link>
                ) : onOpen ? (
                    <Button
                        title={`Open ${title}`}
                        type="button"
                        variant="ghost"
                        color="text"
                        onClick={onOpen}
                        className="block w-full min-w-0 h-auto! px-0! py-0! text-left hover:bg-transparent! hover:underline"
                    >
                        {title_content}
                    </Button>
                ) : (
                    title_content
                )}
                {subtitle ? (
                    <Span className="text-xs leading-4 text-ink-secondary truncate w-full">{subtitle}</Span>
                ) : null}
            </Stack>
            {children ? <Row className="shrink-0 gap-1! flex-nowrap">{children}</Row> : null}
        </Row>
    );
}
