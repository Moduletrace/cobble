import Button from "@moduletrace/twui/layout/Button";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import type { BotFace } from "@/src/dict/bot-dict";
import type { TaskChatBot } from "@/src/types";
import botStoneProps from "@/src/utils/bot-stone-props";
import BotAvatar from "./bot-avatar";

type Props = {
    bot: TaskChatBot;
    loading?: boolean;
    disabled?: boolean;
    onPick: () => void;
};

/**
 * One bot in the picker for a workspace-wide task's chat: its stone, name and
 * role. Clicking it opens the chat about the task with that bot.
 */
export default function TaskChatBotRow({ bot, loading, disabled, onPick }: Props) {
    return (
        <Button
            title={`Chat with ${bot.name} about this task`}
            type="button"
            variant="ghost"
            color="text"
            loading={loading}
            disabled={disabled}
            onClick={onPick}
            buttonContentProps={{ className: "w-full min-w-0 flex-nowrap gap-3!" }}
            className="w-full justify-start! px-3! py-2! rounded-default text-left text-ink dark:text-ink hover:bg-ink/5 hover:dark:bg-ink/5 focus-visible:ring-2 focus-visible:ring-ink"
        >
            <BotAvatar
                image_media_id={bot.image_media_id}
                {...botStoneProps({ color: bot.color, stone: bot.stone, hue: bot.hue })}
                face={(bot.face || "idle") as BotFace}
                size={28}
            />
            <Stack className="grow min-w-0 gap-0! items-stretch">
                <Span className="truncate text-sm font-bold leading-5 text-ink">{bot.name}</Span>
                {bot.role ? (
                    <Span className="truncate text-[12px] leading-4 text-ink-secondary">{bot.role}</Span>
                ) : null}
            </Stack>
        </Button>
    );
}
