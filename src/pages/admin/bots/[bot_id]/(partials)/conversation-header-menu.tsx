import { useContext } from "react";
import Paper from "@moduletrace/twui/elements/Paper";
import Stack from "@moduletrace/twui/layout/Stack";
import Divider from "@moduletrace/twui/layout/Divider";
import {
    FolderOpen,
    History,
    MessageSquareShare,
    Settings,
} from "lucide-react";
import type { BUN_SQLITE_COBBLE_WORKSPACES } from "@/db/types/db";
import type { BotWithLastMessage, HarnessOverview } from "@/src/types";
import BotSessionsModal from "@/src/components/general/bot-sessions-modal";
import ContinueSessionButton from "@/src/components/general/continue-session-button";
import { AppContext } from "@/src/pages/__root";
import canManageCrew from "@/src/utils/rbac/can-manage-crew";
import isPassThroughUser from "@/src/utils/rbac/is-pass-through-user";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";
import BotComputersModal from "./bot-computers-modal";
import BotFilesModal from "./bot-files-modal";
import BotTasksModal from "./bot-tasks-modal";
import BotRoutinesModal from "./bot-routines-modal";
import BotHooksModal from "./bot-hooks-modal";
import BotModelsModal from "./bot-models-modal";
import BotAdminMenuItem from "./bot-admin-menu-item";
import BotWorkspaceInstructionsModal from "./bot-workspace-instructions-modal";
import HeaderMenuItem from "./header-menu-item";
import NewSessionButton from "./new-session-button";
import CopyChatMenuItem from "./copy-chat-menu-item";
import StopBotButton from "./stop-bot-button";

type Props = {
    bot: BotWithLastMessage;
    /**
     * The workspace the conversation is in: its name shows under the
     * bot's, and the models modal edits its models.
     */
    workspace?: BUN_SQLITE_COBBLE_WORKSPACES | null;
    /**
     * A bot message arrived in another session of this conversation.
     */
    has_other_unread?: boolean;
    /**
     * The computer the bot is on, shown on its row.
     */
    computer_name?: string | null;
    /**
     * The text model the bot runs on, shown on its row.
     */
    model_name?: string | null;
    /**
     * After the models modal saved, so the header shows the new model.
     */
    on_model_saved: (harnesses: HarnessOverview[]) => void;
    /**
     * A row is opening something: the menu closes, leaving only that.
     */
    on_open: () => void;
    /**
     * In a workspace: whether the bot is its admin, kept by the header.
     */
    is_admin?: boolean;
    on_admin_changed?: (is_admin: boolean) => void;
};

/**
 * The conversation header's menu: the sessions, a new (fresh) session,
 * continuing in a new session with a summary of this one, copying
 * the session, its files, tasks, routines and hooks, the bot's computer, its models, in a workspace its
 * instructions there and making it the admin there, its
 * settings and, while it works, stopping it. A
 * row that opens a modal closes the menu first, so the modal never sits
 * behind an open menu. The debug view is what the session's runs did in
 * detail, beside the thread.
 */
export default function ConversationHeaderMenu({
    bot,
    workspace,
    has_other_unread,
    computer_name,
    model_name,
    on_model_saved,
    on_open,
    is_admin,
    on_admin_changed,
}: Props) {
    const { pageProps } = useContext(AppContext);
    const can_open_settings =
        bot.kind == "coordinator"
            ? isPassThroughUser({ user_types: pageProps?.user_types })
            : canManageCrew({ user_types: pageProps?.user_types });
    /**
     * Hooks start work, so a read-only user doesn't get them.
     */
    const can_make_hooks = !isReadOnlyUser({
        user_types: pageProps?.user_types,
    });
    /**
     * A bot's instructions for one workspace, only there, for crew
     * managers (the coordinator's too: only the super admin sees it).
     */
    const can_edit_here = Boolean(
        workspace?.id && canManageCrew({ user_types: pageProps?.user_types }),
    );
    /**
     * Admin is per workspace, so only in one, for a worker, and only for
     * those who hand out roles.
     */
    const can_set_admin = Boolean(
        workspace?.id &&
        bot.kind != "coordinator" &&
        canManageCrew({ user_types: pageProps?.user_types }),
    );

    return (
        <Paper
            role="menu"
            className="min-w-[220px] p-0! py-1 gap-0! items-stretch rounded-default bg-surface dark:bg-surface border-hairline dark:border-hairline shadow-popover! dark:shadow-popover!"
        >
            <Stack className="w-full gap-0! items-stretch">
                <BotSessionsModal
                    bot={bot}
                    command="sessions"
                    workspace_id={workspace?.id || null}
                    has_other_unread={has_other_unread}
                    target={
                        <HeaderMenuItem
                            icon={History}
                            title="Chat sessions"
                            hint={has_other_unread ? "New" : undefined}
                            description={
                                has_other_unread
                                    ? "Sessions: new messages in another session"
                                    : "Sessions"
                            }
                        />
                    }
                    target_wrapper_props={{ className: "w-full" }}
                    on_open={on_open}
                />
                <NewSessionButton
                    menu
                    bot_id={Number(bot.id)}
                    workspace_id={workspace?.id || null}
                    on_open={on_open}
                />
                <ContinueSessionButton
                    bot_id={Number(bot.id)}
                    workspace_id={workspace?.id || null}
                    render={({ loading, onClick }) => (
                        <HeaderMenuItem
                            icon={MessageSquareShare}
                            title="Continue in a new session"
                            loading={loading}
                            disabled={loading}
                            onClick={onClick}
                        />
                    )}
                />
                <CopyChatMenuItem
                    bot_id={Number(bot.id)}
                    workspace_id={workspace?.id || null}
                    on_open={on_open}
                />
                <CopyChatMenuItem
                    debug
                    bot_id={Number(bot.id)}
                    workspace_id={workspace?.id || null}
                    on_open={on_open}
                />
                <BotFilesModal
                    menu
                    bot={bot}
                    workspace={workspace}
                    command="files"
                    on_open={on_open}
                />
                <BotTasksModal
                    menu
                    bot={bot}
                    workspace={workspace}
                    command="tasks"
                    on_open={on_open}
                />
                <BotRoutinesModal
                    menu
                    bot={bot}
                    workspace={workspace}
                    command="routines"
                    on_open={on_open}
                />
                {can_make_hooks ? (
                    <BotHooksModal
                        bot={bot}
                        workspace={workspace}
                        command="hooks"
                        on_open={on_open}
                    />
                ) : null}
                <BotComputersModal
                    menu
                    bot={bot}
                    workspace_name={
                        workspace?.id
                            ? workspace.name || "This workspace"
                            : null
                    }
                    menu_hint={computer_name}
                    command="computers"
                    on_open={on_open}
                />
                <BotModelsModal
                    key={bot.id}
                    menu
                    bot={bot}
                    workspace={workspace}
                    menu_hint={model_name}
                    command="models"
                    on_open={on_open}
                    onSaved={on_model_saved}
                />
                {can_edit_here && workspace?.id ? (
                    <BotWorkspaceInstructionsModal
                        bot={bot}
                        workspace={workspace}
                        command="instructions"
                        on_open={on_open}
                    />
                ) : null}
                {can_set_admin && workspace?.id ? (
                    <BotAdminMenuItem
                        bot_id={Number(bot.id)}
                        bot_name={bot.name}
                        workspace_id={Number(workspace.id)}
                        workspace_name={workspace.name}
                        is_admin={Boolean(is_admin)}
                        on_changed={(value) => on_admin_changed?.(value)}
                    />
                ) : null}
            </Stack>
            <Divider className="my-1 mx-3 w-auto border-hairline dark:border-hairline" />
            <StopBotButton menu bot_name={bot.name} />
            {can_open_settings ? (
                <>
                    <Divider className="my-1 mx-3 w-auto border-hairline dark:border-hairline" />
                    <HeaderMenuItem
                        icon={Settings}
                        title="Settings"
                        description={`${bot.name || "This bot"}'s settings`}
                        href={`/admin/settings/bots/${bot.id}`}
                    />
                </>
            ) : null}
        </Paper>
    );
}
