import { useContext } from "react";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { AppContext } from "@/src/pages/__root";
import type { TaskNote } from "@/src/types";
import botStoneProps from "@/src/utils/bot-stone-props";
import relativeTime from "@/src/utils/relative-time";
import userInitials from "@/src/utils/user-initials";
import BotAvatar from "./bot-avatar";
import MarkdownText from "./markdown-text";
import UserAvatar from "./user-avatar";

type Props = {
    note: TaskNote;
};

/**
 * One note on an opened task: who wrote it (the user, or the bot with its
 * avatar), how long ago, and what it says (markdown, like a message).
 */
export default function TaskNoteRow({ note }: Props) {
    const { pageProps } = useContext(AppContext);
    const by_user = note.author == "user";
    const user = pageProps?.user;

    return (
        <Row className="w-full gap-3! flex-nowrap items-start">
            {by_user ? (
                <UserAvatar
                    src={user?.image_thumbnail || user?.image}
                    img_err_src={user?.image}
                    initials={userInitials(user || {})}
                    size="sm"
                />
            ) : (
                <BotAvatar
                    image_media_id={note.bot_image_media_id}
                    {...botStoneProps({ color: note.bot_color, stone: note.bot_stone, hue: note.bot_hue })}
                    face="idle"
                    size={24}
                    still
                />
            )}
            <Stack className="grow min-w-0 gap-1! items-stretch">
                <Row className="w-full min-h-6 gap-2! flex-nowrap items-center">
                    <Span className="min-w-0 truncate text-[13px] font-bold leading-[18px] text-ink">
                        {by_user ? "You" : note.bot_name || "Bot"}
                    </Span>
                    {note.created_at ? (
                        <Span className="shrink-0 text-[11px] leading-4 text-ink-secondary">
                            {relativeTime({ at: Number(note.created_at) })}
                        </Span>
                    ) : null}
                </Row>
                {note.text ? <MarkdownText text={note.text} /> : null}
            </Stack>
        </Row>
    );
}
