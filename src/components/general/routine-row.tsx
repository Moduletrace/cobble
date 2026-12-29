import { ArrowRightLeft, CalendarClock, MessageCircle, MessagesSquare, Pause, Pencil, Play, Trash2 } from "lucide-react";
import type { BotFace } from "@/src/dict/bot-dict";
import botStoneProps from "@/src/utils/bot-stone-props";
import type { CronJobWithNames } from "@/src/types";
import SettingsListRow from "@/src/pages/admin/settings/(partials)/settings-list-row";
import SettingsRowMenu from "@/src/pages/admin/settings/(partials)/settings-row-menu";
import SettingsRowMenuItem from "@/src/pages/admin/settings/(partials)/settings-row-menu-item";
import SettingsRowMenuPanel from "@/src/pages/admin/settings/(partials)/settings-row-menu-panel";
import routineState from "@/src/utils/routine-state";
import routineSubtitle from "@/src/utils/routine-subtitle";
import conversationHref from "@/src/utils/conversation-href";
import useRoutineChat from "@/src/hooks/use-routine-chat";
import BotAvatar from "./bot-avatar";
import RowIconButton from "./row-icon-button";

type Props = {
    cron_job: CronJobWithNames;
    busy?: boolean;
    onToggle: () => void;
    onEdit: () => void;
    /**
     * What clicking its name does: opens its own modal, over the list.
     */
    onOpen?: () => void;
    onDelete: () => void;
    /**
     * Hand it to another bot where it runs.
     */
    onHandOver?: () => void;
    /**
     * In a conversation's own modal the Chat link and the bot's and
     * workspace's names are already the ones on screen.
     */
    compact?: boolean;
};

/**
 * One routine: its bot's avatar, its name (Paused or Done when it is, or
 * Needs a new time for a one-off whose run didn't succeed), whose it is
 * and when it runs, then a button that opens its chat (its newest thread,
 * made then when it has none yet) and a menu with Chat (its bot's), Pause or
 * Resume (Reschedule, which edits it, for that one-off), Edit, Hand over and
 * Delete.
 */
export default function RoutineRow({
    cron_job,
    busy,
    onToggle,
    onEdit,
    onOpen,
    onDelete,
    onHandOver,
    compact,
}: Props) {
    const chat = useRoutineChat({ cron_job });
    const title = cron_job.title || `Routine ${cron_job.id}`;
    const { needs_time, label } = routineState({ cron_job });
    const chat_url = conversationHref({
        bot_id: cron_job.bot_id!,
        workspace_id: cron_job.workspace_id,
    });

    return (
        <SettingsListRow
            avatar={
                <BotAvatar
                    image_media_id={cron_job.bot_image_media_id}
                    {...botStoneProps({ color: cron_job.bot_color, stone: cron_job.bot_stone, hue: cron_job.bot_hue })}
                    face={(cron_job.bot_face || "idle") as BotFace}
                />
            }
            title={title}
            onOpen={onOpen}
            badge={label}
            subtitle={
                chat.problem ||
                routineSubtitle({
                    cron_job,
                    show_bot: !compact,
                    show_workspace: !compact,
                })
            }
        >
            <RowIconButton
                icon={MessagesSquare}
                title={`Open ${title}'s chat`}
                href={chat.href}
                loading={chat.opening}
                onClick={chat.open}
            />
            <SettingsRowMenu title={`${title} menu`} disabled={busy}>
                <SettingsRowMenuPanel>
                    {compact ? null : (
                        <SettingsRowMenuItem
                            icon={MessageCircle}
                            title="Chat"
                            description={`Chat with ${cron_job.bot_name || "the bot"}`}
                            href={chat_url}
                        />
                    )}
                    {needs_time ? (
                        <SettingsRowMenuItem
                            icon={CalendarClock}
                            title="Reschedule"
                            description={`Give ${title} a new time to run`}
                            onClick={onEdit}
                        />
                    ) : (
                        <SettingsRowMenuItem
                            icon={cron_job.enabled ? Pause : Play}
                            title={cron_job.enabled ? "Pause" : "Resume"}
                            description={cron_job.enabled ? `Pause ${title}` : `Resume ${title}`}
                            onClick={onToggle}
                        />
                    )}
                    <SettingsRowMenuItem icon={Pencil} title="Edit" description={`Edit ${title}`} onClick={onEdit} />
                    {onHandOver ? (
                        <SettingsRowMenuItem
                            icon={ArrowRightLeft}
                            title="Hand over"
                            description={`Hand ${title} to another bot`}
                            onClick={onHandOver}
                        />
                    ) : null}
                    <SettingsRowMenuItem icon={Trash2} title="Delete" description={`Delete ${title}`} onClick={onDelete} />
                </SettingsRowMenuPanel>
            </SettingsRowMenu>
        </SettingsListRow>
    );
}