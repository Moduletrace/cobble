import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import type { BotActiveChat, BotWithLastMessage } from "@/src/types";
import BotActiveChatCard from "./bot-active-chat-card";

type Props = {
    bot: BotWithLastMessage;
    chats: BotActiveChat[];
};

/**
 * The end of a conversation: the user's other conversations with the same
 * bot that have a run open right now, so a face that says "working" also
 * says where. Nothing when the bot works nowhere else.
 */
export default function BotActiveChats({ bot, chats }: Props) {
    if (!chats.length) return null;

    const name = bot.name || `Bot #${bot.id}`;

    return (
        <Stack aria-label={`${name} is also working in`} className="w-full gap-1.5! items-stretch">
            <Span className="text-xs font-bold leading-4 text-ink-secondary">{`${name} is also working in`}</Span>
            {chats.map((chat) => (
                <BotActiveChatCard key={chat.session_id} bot={bot} chat={chat} />
            ))}
        </Stack>
    );
}
