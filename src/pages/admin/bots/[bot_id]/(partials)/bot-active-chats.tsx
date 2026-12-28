import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import type { BotActiveChat, BotWithLastMessage } from "@/src/types";
import BotActiveChatCard from "./bot-active-chat-card";
import Paper from "@moduletrace/twui/elements/Paper";

type Props = {
    bot: BotWithLastMessage;
    chats: BotActiveChat[];
    show_heading?: boolean;
};

/**
 * The end of a conversation: the user's other conversations with the same
 * bot that have a run open right now, so a face that says "working" also
 * says where. Nothing when the bot works nowhere else.
 */
export default function BotActiveChats({
    bot,
    chats,
    show_heading = true,
}: Props) {
    if (!chats.length) return null;

    const name = bot.name || `Bot #${bot.id}`;
    const heading = `${name} is also working in`;

    return (
        <Paper>
            <Stack
                aria-label={show_heading ? heading : "Other sessions"}
                className="w-full gap-1.5! items-stretch"
            >
                {show_heading ? (
                    <Span className="text-xs font-bold leading-4 text-ink-secondary">
                        {heading}
                    </Span>
                ) : null}
                {chats.map((chat) => (
                    <BotActiveChatCard
                        key={chat.session_id}
                        bot={bot}
                        chat={chat}
                        transparent_bg
                    />
                ))}
            </Stack>
        </Paper>
    );
}
