import Link from "@moduletrace/twui/layout/Link";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { twMerge } from "tailwind-merge";
import BotAvatar from "@/src/components/general/bot-avatar";
import type { BotFace } from "@/src/dict/bot-dict";
import type { BotWithLastMessage } from "@/src/types";
import botStoneProps from "@/src/utils/bot-stone-props";

type Props = {
    bot: BotWithLastMessage;
    href: string;
    /**
     * The workspace the chat is in; none for the bot's own chat.
     */
    workspace_name?: string | null;
    /**
     * The chat already on screen.
     */
    current?: boolean;
};

/**
 * One worker in the coordinator's Crew tab: its live stone, its name, its
 * status line and the chat it's in, linking to that chat.
 */
export default function CrewAttentionRow({ bot, href, workspace_name, current }: Props) {
    const name = bot.name || `Bot #${bot.id}`;
    const place = workspace_name ? `In ${workspace_name}` : "Its own chat";
    const title = workspace_name ? `Open ${name} in ${workspace_name}` : `Open ${name}`;

    return (
        <Link
            href={href}
            title={title}
            aria-label={title}
            aria-current={current ? "page" : undefined}
            className={twMerge(
                "flex shrink-0 items-center gap-3 rounded-default px-2 py-2 leading-normal text-ink",
                "hover:opacity-100 hover:bg-sunken transition-colors duration-[var(--m-fast)]",
                "focus-visible:ring-2 focus-visible:ring-ink",
                current && "bg-sunken",
            )}
        >
            <Span className="shrink-0 flex items-center justify-center">
                <BotAvatar
                    image_media_id={bot.image_media_id}
                    {...botStoneProps({ color: bot.color, stone: bot.stone, hue: bot.hue })}
                    face={(bot.face || "idle") as BotFace}
                />
            </Span>
            <Stack className="grow min-w-0 gap-0!">
                <Span className="w-full text-sm font-bold leading-5 text-ink truncate">{name}</Span>
                <Span className="w-full text-xs leading-4 text-ink-secondary truncate">
                    {bot.status_line ? `${bot.status_line} · ${place}` : place}
                </Span>
            </Stack>
        </Link>
    );
}
