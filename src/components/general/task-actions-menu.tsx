import { ArrowRightLeft, ListTree, MessageSquare, Pencil, Trash2, Unlink, Users } from "lucide-react";
import { OpenTaskStatuses } from "@/src/dict/task-dict";
import SettingsRowMenu from "@/src/pages/admin/settings/(partials)/settings-row-menu";
import SettingsRowMenuItem from "@/src/pages/admin/settings/(partials)/settings-row-menu-item";
import SettingsRowMenuPanel from "@/src/pages/admin/settings/(partials)/settings-row-menu-panel";
import type { TaskDetail } from "@/src/types";

type Props = {
    task: TaskDetail;
    /**
     * A crew manager can change it, hand it over, split it and delete it.
     */
    can_manage?: boolean;
    /**
     * The user can open its chat thread (anyone not read-only).
     */
    can_chat?: boolean;
    busy?: boolean;
    onChat: () => void;
    onHandOver: () => void;
    onMakeWorkspaceWide: () => void;
    onLinkSubtask: () => void;
    onUnlinkParent: () => void;
    onEdit: () => void;
    onDelete: () => void;
};

/**
 * Everything a task opened in its modal can do, behind one three-dot menu:
 * its chat, then for a crew manager hand-over, workspace-wide, subtask links,
 * edit and delete. Shows nothing when the user has none of them.
 */
export default function TaskActionsMenu({
    task,
    can_manage,
    can_chat,
    busy,
    onChat,
    onHandOver,
    onMakeWorkspaceWide,
    onLinkSubtask,
    onUnlinkParent,
    onEdit,
    onDelete,
}: Props) {
    if (!can_manage && !can_chat) return null;

    const open = (OpenTaskStatuses as readonly string[]).includes(task.status || "");
    const linked = Boolean(task.parent_task_id) || Boolean(Number(task.subtask_count || 0));
    const bots_task_in_workspace = Boolean(task.workspace_id && task.bot_id && !task.parent_task_id);

    return (
        <SettingsRowMenu title="Task actions" disabled={busy}>
            <SettingsRowMenuPanel>
                {can_chat ? (
                    <SettingsRowMenuItem
                        icon={MessageSquare}
                        title="Chat"
                        description={
                            task.bot_id
                                ? `Talk it through with ${task.bot_name || "its bot"}, in a thread of its own.`
                                : "Pick a bot in the workspace to talk it through with."
                        }
                        onClick={onChat}
                    />
                ) : null}
                {can_manage && open ? (
                    <SettingsRowMenuItem
                        icon={ArrowRightLeft}
                        title="Hand over"
                        description={
                            linked ? "It's linked to another task: unlink it first." : "Give it to another bot."
                        }
                        disabled={linked}
                        onClick={onHandOver}
                    />
                ) : null}
                {can_manage && open && bots_task_in_workspace ? (
                    <SettingsRowMenuItem
                        icon={Users}
                        title="Make workspace-wide"
                        description="Every bot in the workspace works on it."
                        onClick={onMakeWorkspaceWide}
                    />
                ) : null}
                {can_manage && bots_task_in_workspace ? (
                    <SettingsRowMenuItem
                        icon={ListTree}
                        title="Make it a subtask of..."
                        description="The piece of a workspace-wide task this bot took on."
                        onClick={onLinkSubtask}
                    />
                ) : null}
                {can_manage && task.parent_task_id ? (
                    <SettingsRowMenuItem
                        icon={Unlink}
                        title="Unlink from parent"
                        description="It becomes a task of its own."
                        onClick={onUnlinkParent}
                    />
                ) : null}
                {can_manage ? <SettingsRowMenuItem icon={Pencil} title="Edit" onClick={onEdit} /> : null}
                {can_manage ? (
                    <SettingsRowMenuItem
                        icon={Trash2}
                        title="Delete"
                        description="Its notes and links go with it."
                        onClick={onDelete}
                    />
                ) : null}
            </SettingsRowMenuPanel>
        </SettingsRowMenu>
    );
}
