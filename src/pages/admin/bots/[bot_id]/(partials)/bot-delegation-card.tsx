import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { twMerge } from "tailwind-merge";
import BotAvatar from "@/src/components/general/bot-avatar";
import WorkingSpinner from "@/src/layouts/bots/(partials)/working-spinner";
import type { BotStoneShape } from "@/src/dict/bot-dict";
import type { BotDelegation } from "@/src/types";
import botStoneProps from "@/src/utils/bot-stone-props";

type Props = {
    delegation: BotDelegation;
};

/**
 * One piece of work handed to another bot: that bot's stone, who it is and
 * what it is doing, as the bot's own name followed by a short state line.
 */
export default function BotDelegationCard({ delegation }: Props) {
    const name = delegation.target_name || `Bot #${delegation.target_bot_id}`;
    const pending = delegation.status == "pending";
    const line = pending ? `Waiting for the coordinator to pass this on to ${name}` : `${name} is working...`;
    const stone = botStoneProps({
        color: delegation.target_color,
        stone: delegation.target_stone,
        hue: delegation.target_hue,
    });

    return (
        <Stack
            role="status"
            className={twMerge(
                "w-full flex-row! items-center gap-3 rounded-default border border-solid border-hairline bg-paper px-3 py-2",
            )}
        >
            <Span className="shrink-0 flex items-center justify-center">
                <BotAvatar
                    image_media_id={delegation.target_image_media_id}
                    {...stone}
                    stone={stone.stone as BotStoneShape}
                    face={pending ? "idle" : "working"}
                    size={28}
                />
            </Span>
            <Stack className="grow min-w-0 gap-0!">
                <Span className="w-full text-sm font-bold leading-5 text-ink truncate">{line}</Span>
                {delegation.title ? (
                    <Span className="w-full text-xs leading-4 text-ink-secondary truncate">{delegation.title}</Span>
                ) : null}
            </Stack>
            {pending ? null : (
                <WorkingSpinner color={delegation.target_kind == "coordinator" ? null : delegation.target_color} />
            )}
        </Stack>
    );
}
