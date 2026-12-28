import Link from "@moduletrace/twui/layout/Link";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { twMerge } from "tailwind-merge";
import BotAvatar from "@/src/components/general/bot-avatar";
import WorkspaceAvatar from "@/src/components/general/workspace-avatar";
import WorkingSpinner from "@/src/layouts/bots/(partials)/working-spinner";
import type { BotFace } from "@/src/dict/bot-dict";
import type { BotActiveChat, BotWithLastMessage } from "@/src/types";
import botStoneProps from "@/src/utils/bot-stone-props";

type Props = {
    bot: BotWithLastMessage;
    chat: BotActiveChat;
    transparent_bg?: boolean;
};

const ThreadKindLabels = {
    routine: "Routine",
    hook: "Hook",
    task: "Task",
} as const;

/**
 * One other conversation of the bot's with a run open: where it is (the
 * workspace, or the bot's own chat), the thread, what the run is on, and
 * a link there. A queued run says so; a working one turns the bot's
 * spinner.
 */
export default function BotActiveChatCard({
    bot,
    chat,
    transparent_bg,
}: Props) {
    const place = chat.workspace_id
        ? chat.workspace_name || `Workspace #${chat.workspace_id}`
        : "Its own chat";
    const kind = chat.thread_kind ? ThreadKindLabels[chat.thread_kind] : null;
    const thread = [kind, chat.title].filter(Boolean).join(": ");
    const doing =
        chat.step ||
        chat.job_title ||
        (chat.job_kind == "reply" ? "Writing a reply" : "Working on a run");
    const detail = [thread, doing].filter(Boolean).join(" · ");
    const queued = chat.job_status != "processing";
    const title = chat.workspace_id
        ? `Open ${bot.name || "the bot"} in ${place}`
        : `Open ${bot.name || "the bot"}'s own chat`;

    return (
        <Link
            href={chat.href}
            title={title}
            aria-label={title}
            className={twMerge(
                "flex w-full items-center gap-3 rounded-default border border-solid border-hairline px-3 py-2 leading-normal text-ink",
                "hover:opacity-100 hover:bg-sunken transition-colors duration-[var(--m-fast)]",
                "focus-visible:ring-2 focus-visible:ring-ink",
                transparent_bg ? "" : "bg-paper ",
            )}
        >
            <Span className="shrink-0 flex items-center justify-center">
                {chat.workspace_id ? (
                    <WorkspaceAvatar
                        image_media_id={chat.workspace_image_media_id}
                        size="md"
                    />
                ) : (
                    <BotAvatar
                        image_media_id={bot.image_media_id}
                        {...botStoneProps({
                            color: bot.color,
                            stone: bot.stone,
                            hue: bot.hue,
                        })}
                        face={(bot.face || "idle") as BotFace}
                        size={28}
                    />
                )}
            </Span>
            <Stack className="grow min-w-0 gap-0!">
                <Span className="w-full text-sm font-bold leading-5 text-ink truncate">
                    {place}
                </Span>
                <Span className="w-full text-xs leading-4 text-ink-secondary truncate">
                    {detail}
                </Span>
            </Stack>
            {queued ? (
                <Span className="shrink-0 text-xs leading-4 text-ink-secondary">
                    Queued
                </Span>
            ) : (
                <WorkingSpinner
                    color={bot.kind == "coordinator" ? null : bot.color}
                />
            )}
        </Link>
    );
}
