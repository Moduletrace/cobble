import type { BotProcessStatus } from "@/src/dict/bot-process-dict";
import type { MemoryEdit } from "@/src/bots-queue/memory-review/memory-review-schema";
import type {
    BUN_SQLITE_COBBLE_ALL_TYPEDEFS,
    BUN_SQLITE_COBBLE_BOT_MESSAGES,
    BUN_SQLITE_COBBLE_BOT_SESSIONS,
    BUN_SQLITE_COBBLE_BOT_TASK_STEPS,
    BUN_SQLITE_COBBLE_BOT_TASKS,
    BUN_SQLITE_COBBLE_BOTS,
    BUN_SQLITE_COBBLE_BOTS_QUEUE_UPDATES,
    BUN_SQLITE_COBBLE_COMPUTERS,
    BUN_SQLITE_COBBLE_CRON_JOBS,
    BUN_SQLITE_COBBLE_BOT_HOOKS,
    BUN_SQLITE_COBBLE_BOT_HOOK_EVENTS,
    BUN_SQLITE_COBBLE_HOST_DIRECTORIES,
    BUN_SQLITE_COBBLE_HOST_DIRECTORY_CHECKS,
    BUN_SQLITE_COBBLE_HOST_DIRECTORY_COMPUTERS,
    BUN_SQLITE_COBBLE_HOST_DIRECTORY_WORKSPACES,
    BUN_SQLITE_COBBLE_MEDIA,
    BUN_SQLITE_COBBLE_TASK_MEDIA,
    BUN_SQLITE_COBBLE_TASK_NOTES,
    BUN_SQLITE_COBBLE_TASKS,
    BUN_SQLITE_COBBLE_USER_TYPES,
    BUN_SQLITE_COBBLE_USERS,
    BUN_SQLITE_COBBLE_WORKSPACES,
    BunSQLiteTables,
} from "@/db/types/db";
import type { UserTypes } from "../dict/user-types-dict";
import type { AppNetworkStatus } from "../dict/app-network-dict";
import type { BotPermissions, BotTypes } from "../dict/bot-types-dict";
import type { BotJobKind } from "../dict/bot-queue-dict";
import type { StorageVolume } from "../utils/storage-volumes";
import type { RunningVersion } from "../utils/running-version";
import type { WebsocketRooms } from "../dict/websocket-rooms";
import type { LucideIcon } from "lucide-react";
import type { ServerQueryParam } from "@moduletrace/bun-sqlite";
import type { MediaParadigms, MediaTypes } from "../dict/media-dict";
import type { GeneralSettingsSectionValues } from "../dict/general-settings-dict";
import type { APIResponseObject, BunextPageModuleServerReturnURLObject } from "@moduletrace/bunext/types";
import type { BUN_SQLITE_COBBLE_USERS_JOIN } from "./sql-joins";
import type { ImageInputToBase64FunctionReturn } from "@moduletrace/twui/utils/form/imageInputToBase64";
import type { HarnessKind } from "../dict/harness-dict";
import type { HarnessParameterKey } from "../dict/harness-parameter-dict";
import type { HarnessProviderKind } from "../dict/harness-provider-dict";
import type { EnvParadigm, KnownEnv, SecretRequestStatus } from "../dict/env-dict";
import type { BotQuestionKind, BotQuestionStatus } from "../dict/bot-question-dict";
import type { BotPlanState, BotPlanStepState } from "../dict/bot-plan-dict";
import type { ContainerStatus } from "../dict/computer-dict";
import type { HostDirectoryAccess } from "../dict/host-directory-dict";
import type { BotFace, BotKind, BotMessageReactionEmoji } from "../dict/bot-dict";
import type { BotTraceKind } from "../dict/bot-trace-dict";
import type { CallContextRole } from "@/src/dict/call-context-dict";
import type { HarnessCallSettings, TokenUsageSummary } from "../harness/usage/types";
import type { RunLimit } from "../utils/run-limit";
import type { McpAuthScheme, McpServerStatus, McpTransport } from "../dict/mcp-dict";
import type {
    ConnectorAccountStatus,
    ConnectorAppFilter,
    ConnectorProviderId,
    ConnectorRequestStatus,
    ConnectorStatus,
} from "../dict/connector-dict";
import type { ExtensionProposalKind, ExtensionProposalStatus } from "../dict/extension-proposal-dict";
import type { HookProposalAction } from "../dict/bot-hook-dict";
import type { InfraProposalAction, InfraProposalKind } from "../dict/infra-proposal-dict";
import type { CoordinatorRequestStatus } from "../dict/coordinator-request-dict";
import type { ServiceHealthCheck, ServiceRestartPolicy, ServiceStatus } from "../dict/service-dict";
import type { CustomContainerRestartPolicy, CustomContainerSource, CustomContainerStatus } from "../dict/custom-container-dict";
import type { CustomContainerEnvRef, CustomContainerVolume } from "../schemas/custom-container-schema";
import type { PwaInstallIcon } from "../data/pwa-data";
import type {
    CustomToolHttpMethod,
    CustomToolKind,
    CustomToolScriptLanguage,
    CustomToolStatus,
} from "../dict/custom-tool-dict";

export type User = {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    username?: string;
    image?: string;
    image_thumbnail?: string;
    logged_in_status: boolean;
    verification_status?: number;
    date?: number;
    csrf?: string;
    roles?: string;
};

/**
 * A bot row with its face and status line as the user it's for sees them
 * (`botFaceSql`). Faces are per user, so a bot row read without one has
 * neither.
 */
export type BotWithFace = BUN_SQLITE_COBBLE_BOTS & {
    face?: BotFace;
    status_line?: string;
    /**
     * The workspace of the conversation whose job set the face, null for
     * the bot's own chat: where the coordinator's Crew list links it.
     */
    face_workspace_id?: number | null;
};

/**
 * A bot row plus its conversation (in its own chat or one workspace):
 * unread, latest activity and latest message, for the rail.
 */
export type BotWithLastMessage = BotWithFace & {
    /**
     * In a workspace's crew: the bot is that workspace's admin
     * (`bot_types`), shown with `AdminShield` beside its name.
     */
    is_admin?: boolean | null;
    unread?: number | null;
    last_activity_at?: number | null;
    last_message_text?: string | null;
    last_message_at?: number | null;
    /**
     * When this user last opened a conversation with it (`bot_user_visits`).
     */
    last_visited_at?: number | null;
};

/**
 * A bot's schedule with what the routines page shows beside it: the bot
 * and the workspace it runs in.
 */
/**
 * A bot a task or routine can be handed over to, for the picker.
 */
export type HandOverTarget = {
    id: number;
    name: string;
};

/**
 * A bot the user can chat with about a workspace-wide task, for the picker:
 * just enough to draw its stone and name.
 */
export type TaskChatBot = {
    id: number;
    name: string;
    kind?: string | null;
    color?: string | null;
    stone?: string | null;
    hue?: string | null;
    image_media_id?: number | null;
    face?: BotFace;
    role?: string | null;
};

export type CronJobWithNames = BUN_SQLITE_COBBLE_CRON_JOBS & {
    bot_name?: string | null;
    bot_kind?: string | null;
    bot_hue?: string | null;
    bot_color?: string | null;
    bot_stone?: string | null;
    bot_face?: string | null;
    bot_image_media_id?: number | null;
    workspace_name?: string | null;
    /**
     * Its newest thread with its bot where it runs, for its chat button.
     */
    latest_session_id?: number | null;
};

/**
 * A bot's hook as its owner sees it: never its token hash or signing
 * secret, only whether it has one, with its bot (its face as the user sees
 * it) and workspace names.
 */
export type BotHookWithNames = Omit<BUN_SQLITE_COBBLE_BOT_HOOKS, "token_hash" | "signing_secret" | "watch_token"> & {
    has_signing_secret?: number | null;
    /**
     * For browser notifications: the watched computer's name.
     */
    watch_computer_name?: string | null;
    bot_name?: string | null;
    bot_kind?: string | null;
    bot_hue?: string | null;
    bot_color?: string | null;
    bot_stone?: string | null;
    bot_face?: string | null;
    bot_image_media_id?: number | null;
    workspace_name?: string | null;
    /**
     * The session its latest call left its messages in, for its thread.
     */
    latest_session_id?: number | null;
};

/**
 * One call to a hook with its hook's name and bot, as searches list it
 * (`searchHookCallsSql`): payload and response are previews there, whole
 * in `grabBotHookEvent`.
 */
export type BotHookCall = BUN_SQLITE_COBBLE_BOT_HOOK_EVENTS & {
    hook_title?: string | null;
    bot_id?: number | null;
    workspace_id?: number | null;
    /**
     * The files its run sent with its answer.
     */
    attachments?: BotMessageAttachment[];
};

/**
 * What syncing a computer's notification watcher did
 * (`syncComputerNotifyWatch`).
 */
export type NotifyWatchSync = {
    ok: boolean;
    /**
     * Whether the watcher runs (false when no hook wants it).
     */
    watching: boolean;
    /**
     * `restarted`: Chrome was restarted so it sends notifications to the
     * watcher. `needs_restart`: it still has to be, once the task working
     * there is done (the next sync does it).
     */
    browser?: "ok" | "restarted" | "needs_restart" | "missing";
    hooks: number;
    error?: string;
};

/**
 * What checking every hook's runner did (`syncHookRunners`).
 */
export type HookRunnerSync = {
    ok: boolean;
    /**
     * Runners that should be up.
     */
    checked: number;
    running: number;
    /**
     * Started this check: missing, dead, or changed (its command, folder or
     * envs, or the app's script).
     */
    started: number;
    /**
     * Stopped this check: no longer wanted (paused, deleted, changed) or
     * found dead.
     */
    stopped: number;
    error?: string;
};

/**
 * A hook just made or given a new token. A URL hook's token is shown this
 * once; a browser-notification hook has none to show, only how setting up
 * its computer's watcher went.
 */
export type BotHookWithToken = {
    hook: BotHookWithNames;
    token?: string;
    watch?: NotifyWatchSync;
};

/**
 * Where a hook can run, for the picker: its bot's own chat
 * (`workspace_id` null) or one of the bot's workspaces.
 */
export type HookPlace = {
    workspace_id: number | null;
    name: string;
};

/**
 * A task with what a list shows beside it: the bot and workspace it belongs
 * to, and its latest note.
 */
export type TaskWithNames = BUN_SQLITE_COBBLE_TASKS & {
    bot_name?: string | null;
    bot_kind?: string | null;
    bot_hue?: string | null;
    bot_color?: string | null;
    bot_stone?: string | null;
    bot_face?: string | null;
    bot_image_media_id?: number | null;
    workspace_name?: string | null;
    /**
     * The workspace's picture, for a workspace-wide task's mark: it is
     * nobody's, so it wears the workspace's face rather than a bot's.
     */
    workspace_image_media_id?: number | null;
    /**
     * Its newest note's text, for the row's second line.
     */
    latest_note?: string | null;
    /**
     * The bot that wrote it; null when the user did.
     */
    latest_note_by?: string | null;
    /**
     * How many files it carries.
     */
    media_count?: number | null;
    /**
     * The workspace-wide task it is a part of, when it is one.
     */
    parent_title?: string | null;
    parent_status?: string | null;
    /**
     * Its parts, when it is workspace-wide: how many and how many still
     * need work.
     */
    subtask_count?: number | null;
    subtask_open_count?: number | null;
};

/**
 * A file linked to a task, joined with the `media` row it's served from.
 */
export type TaskFile = BUN_SQLITE_COBBLE_TASK_MEDIA & {
    media_type?: string | null;
    mime_type?: string | null;
    /**
     * The `media` row's title, when the link has no name of its own.
     */
    media_title?: string | null;
    /**
     * Whether the `media` row is still there.
     */
    missing?: boolean;
    /**
     * Where it sits on the data volume, and its size in bytes, when the
     * file is on disk.
     */
    full_path?: string;
    size?: number;
};

/**
 * A note on a task, with the name of the bot that wrote it.
 */
export type TaskNote = BUN_SQLITE_COBBLE_TASK_NOTES & {
    bot_name?: string | null;
    bot_hue?: TaskWithNames["bot_hue"];
    bot_color?: TaskWithNames["bot_color"];
    bot_stone?: TaskWithNames["bot_stone"];
    bot_image_media_id?: TaskWithNames["bot_image_media_id"];
};

/**
 * A task with its notes and files and who added it, and its parts when it
 * is workspace-wide: what the task modal renders.
 */
export type TaskDetail = TaskWithNames & {
    created_by_bot_name?: string | null;
    created_by_user_name?: string | null;
    notes: TaskNote[];
    files: TaskFile[];
    subtasks: TaskWithNames[];
};

/**
 * A session in a conversation's sessions modal.
 */
export type BotSessionListItem = BUN_SQLITE_COBBLE_BOT_SESSIONS & {
    message_count: number;
    last_message_text?: string | null;
    /**
     * The routine that runs in this session, when one does: its name, shown
     * as a tag on the row.
     */
    routine_title?: string | null;
    /**
     * The tracker task the session is the chat about, when it is one.
     */
    task_title?: string | null;
    /**
     * The hook that runs in this session, when one does.
     */
    hook_title?: string | null;
};

/**
 * A workspace in the rail: unread while any conversation in it is.
 */
export type WorkspaceWithActivity = BUN_SQLITE_COBBLE_WORKSPACES & {
    unread: number;
    last_activity_at?: number | null;
    /**
     * When this user last opened it (`workspace_user_visits`).
     */
    last_visited_at?: number | null;
};

/**
 * One recent conversation in a workspace, for its dashboard: the user's
 * session with the bot, and the bot it's with.
 */
export type WorkspaceActivityItem = BUN_SQLITE_COBBLE_BOT_SESSIONS & {
    message_count: number;
    /**
     * What the session opened with, shown while it has no title yet.
     */
    first_message_text?: string | null;
    last_message_text?: string | null;
    bot_name?: string | null;
    bot_image_media_id?: number | null;
    bot_hue?: string | null;
    bot_color?: string | null;
    bot_stone?: string | null;
    bot_face?: string | null;
};

/**
 * A computer with its container's state, for lists and the Add flow.
 */
export type ComputerWithStatus = BUN_SQLITE_COBBLE_COMPUTERS & {
    status?: ContainerStatus | null;
    /** In a bot's own chat, whether it has a direct grant to remove. */
    direct_access?: number;
    /**
     * Why setting it up failed, while `status` is `failed`.
     */
    error?: string | null;
};

/**
 * One account a host directory was checked as: a bot's own account on a
 * computer (`cb-<bot id>`), or the coordinator's (`gem`).
 */
export type HostDirectoryCheckAccount = {
    bot_id?: number | null;
    name: string;
    uid: number;
    /**
     * Whether it could open the folder at all.
     */
    readable: boolean;
    /**
     * Whether it could write in it.
     */
    writable: boolean;
};

/**
 * What the last check of a host directory found (`probeHostDirectory`):
 * whether the folder could be opened, and by which accounts.
 */
export type HostDirectoryCheck = {
    accounts: HostDirectoryCheckAccount[];
    checked_at: number;
    /**
     * The computer it was checked on: accounts and folder permissions are
     * that computer's, so a check means nothing on another one.
     */
    computer_id?: number | null;
    /**
     * Why the check couldn't answer at all, if it couldn't.
     */
    error?: string | null;
};

/**
 * A host directory linked to a computer, mounted at `hosts/<slug>` in the
 * folder of every bot that reaches it.
 */
export type HostDirectoryComputerLink = BUN_SQLITE_COBBLE_HOST_DIRECTORY_COMPUTERS & {
    computer_name?: string | null;
    /**
     * The uids of every bot that reaches that computer, which is who has to
     * be able to read and write the folder there.
     */
    uids?: number[];
    /**
     * The last check of the folder on that computer, if it was checked.
     */
    check?: HostDirectoryCheck | null;
};

/**
 * A host directory linked to a workspace, mounted at `<slug>` in the
 * workspace's shared folder on every computer it is on.
 */
export type HostDirectoryWorkspaceLink = BUN_SQLITE_COBBLE_HOST_DIRECTORY_WORKSPACES & {
    workspace_name?: string | null;
    /**
     * The workspace's picture, for its row. Null means the workspace icon.
     */
    image_media_id?: number | null;
    /**
     * The computers the workspace is on, where this folder is mounted.
     */
    computer_ids?: number[];
    /**
     * The uids of every bot working in that workspace and of the
     * coordinator, which is who has to be able to read and write the folder.
     */
    uids?: number[];
    /**
     * The last checks of the folder on the workspace's computers, by
     * computer id: each computer's bots read and write it as their own
     * accounts.
     */
    checks?: HostDirectoryCheck[];
};

/**
 * A host directory's last check on one computer (`host_directory_checks`).
 */
export type HostDirectoryCheckRow = BUN_SQLITE_COBBLE_HOST_DIRECTORY_CHECKS & {
    computer_name?: string | null;
    check?: HostDirectoryCheck | null;
};

/**
 * A host directory as one computer or workspace sees it, for its settings
 * page: what its bots may do there and what the last checks found.
 */
export type HostDirectoryMountView = {
    host_directory_id: number;
    name: string;
    source: string;
    access: HostDirectoryAccess;
    checks: HostDirectoryCheck[];
};

/**
 * A folder on the host machine with the links that mount it, for
 * Settings > Host directories.
 */
export type HostDirectoryWithLinks = BUN_SQLITE_COBBLE_HOST_DIRECTORIES & {
    computers: HostDirectoryComputerLink[];
    workspaces: HostDirectoryWorkspaceLink[];
    /**
     * Its last check on each computer it is mounted on.
     */
    checks: HostDirectoryCheck[];
};

/**
 * A bot in a workspace, with what it has for that workspace alone.
 */
export type WorkspaceBot = BotWithLastMessage & {
    workspace_system_prompt?: string | null;
    workspace_memory?: string | null;
};

/**
 * Someone who works in a workspace (`grabWorkspacePeople`), with their
 * role there (`workspace_user_roles`), which bots read when they work for
 * them there.
 */
export type WorkspacePerson = {
    id: number;
    first_name?: string | null;
    last_name?: string | null;
    email?: string | null;
    /**
     * Comma separated, as `grabUsers` gives them.
     */
    user_types?: string | null;
    profile_media_id?: number | null;
    role?: string | null;
    /**
     * 1 when a member chats only with `bot_ids` here
     * (`workspace_users.bots_limited`).
     */
    bots_limited?: number | null;
    /**
     * The workers picked for them here that are still in the workspace,
     * comma separated.
     */
    bot_ids?: string | null;
};

/**
 * A user's roles in workspaces, keyed by workspace id
 * (`grabUserWorkspaceRoles`).
 */
export type WorkspaceUserRoles = Record<string, string>;

/**
 * A bot's instructions and memory for one workspace, as its editor loads
 * them (`api/admin/workspaces/workspace-bot`).
 */
export type WorkspaceBotInstructions = {
    system_prompt: string;
    memory: string;
};

/**
 * A workspace a bot works in, with what the bot has for that workspace
 * alone.
 */
export type BotWorkspace = WorkspaceWithActivity & {
    workspace_system_prompt?: string | null;
    workspace_memory?: string | null;
    /**
     * The bot is this workspace's admin (`bot_types`).
     */
    is_admin?: boolean;
};

/**
 * The task shown in the working-on panel, with its ordered steps.
 */
export type BotTaskWithSteps = BUN_SQLITE_COBBLE_BOT_TASKS & {
    steps: BUN_SQLITE_COBBLE_BOT_TASK_STEPS[];
    /**
     * What its newest job has done so far, oldest first (`grabBotJobUpdates`).
     */
    updates: BUN_SQLITE_COBBLE_BOTS_QUEUE_UPDATES[];
};

/**
 * What stopping a bot reports back: how many of its jobs were stopped and
 * how many of them are still open (an attempt that has to notice its
 * lock is gone can take a heartbeat).
 */
export type BotStoppedPayload = {
    bot_id: number;
    stopped: number;
    remaining: number;
};

/**
 * `server:bot-job-update` data: a step a running job just took, with the
 * task it's for (null for a reply).
 */
export type BotJobUpdateData = BUN_SQLITE_COBBLE_BOTS_QUEUE_UPDATES & {
    task_id: number | null;
    /**
     * The conversation session the job belongs to.
     */
    session_id: number | null;
};

/**
 * `server:bot-trace` data: a running job kept a trace entry the debug view
 * shows. Only the job, never the entry itself: that holds whole tool
 * arguments and results, which the open drawer reads from the API.
 */
export type BotTraceData = {
    job_id: number;
    session_id: number | null;
};

/**
 * A `bot_job_traces` row as the debug view reads it.
 */
export type BotTraceRow = {
    id: number;
    created_at: number;
    job_id: number;
    bot_id: number | null;
    kind: BotTraceKind;
    name: string | null;
    text: string | null;
    reasoning: string | null;
    arguments: string | null;
    result: string | null;
    metadata: string | null;
};

/**
 * One of a session's traced jobs, with everything it did in detail (the
 * debug view's run section).
 */
export type BotTraceJob = {
    id: number;
    kind: string;
    title: string | null;
    status: string;
    created_at: number;
    traces: BotTraceRow[];
};

/**
 * One of a bot's requests to the crew, as its prompt lists them: what is
 * still open and what ended recently.
 */
/**
 * One crew request as the chat reads it: its `[ask:ID]` pill and the bar in
 * the session it opened (`api/admin/bots/ask`).
 */
export type AskOverview = {
    ask_id: number;
    title: string | null;
    status: string;
    target_bot_id: number | null;
    target_name: string | null;
    workspace_id: number | null;
    session_id: number | null;
    previous_session_id: number | null;
    requester_name: string | null;
    /**
     * `hand_over`: a task another bot handed over on the user's word.
     */
    kind: "ask" | "hand_over";
};

export type CrewRequest = {
    id: number;
    title: string | null;
    status: string;
    updated_at?: number;
};

/**
 * `server:bot-session` data: one of the user's conversation sessions was
 * started, named or otherwise changed.
 */
export type BotSessionChangedData = {
    session_id: number;
    bot_id: number;
    workspace_id: number | null;
};

/**
 * `server:bot-created` data: a bot the user can now see, the workspaces
 * it's in, and whether it belongs in their own chat list (the main rail).
 */
export type BotCreatedData = {
    bot: BotWithLastMessage;
    workspace_ids: number[];
    in_own_chat: boolean;
};

/**
 * `server:workspace-created` data: a workspace the user can now see, as
 * their rail lists it.
 */
export type WorkspaceCreatedData = {
    workspace: WorkspaceWithActivity;
};

/**
 * `server:workspace-removed` data: the workspace that was deleted.
 */
export type WorkspaceRemovedData = {
    workspace_id: number;
};

/**
 * `server:bot-removed` data: the bot that was deleted.
 */
export type BotRemovedData = {
    bot_id: number;
};

/**
 * `server:bot-updated` data: the bot's new face and status line, and its
 * active task (null when there is none).
 */
export type BotUpdatedData = {
    id: number;
    face: BotFace;
    status_line: string;
    /**
     * The workspace of the conversation whose job set the face, null for
     * the bot's own chat.
     */
    face_workspace_id?: number | null;
    /**
     * The newest of the user's active tasks, null when there is none. Kept
     * for a reader that wants one; `tasks` has them all, since the newest
     * may be in another conversation.
     */
    task: BotTaskWithSteps | null;
    /**
     * Every active task the user has with the bot, newest first: the
     * conversation picks the one from its own session.
     */
    tasks?: BotTaskWithSteps[];
    /**
     * The computer the bot is on, when the push knows it (a switch, or the
     * live relay). Null means its main one.
     */
    computer_id?: number | null;
    /**
     * The workspaces the bot is in, when the push read them (a membership
     * change). A workspace's crew drops a bot that's no longer in it.
     */
    workspace_ids?: number[];
    /**
     * Its colour and stone, when the push read them (a recolour, or any bot
     * change): every rail row and avatar takes them without a reload.
     */
    color?: string | null;
    stone?: string | null;
    /**
     * Its picture, when the push read it (a bot that set its own face): the
     * rail and the thread swap the stone for it without a reload. Null means
     * it has none.
     */
    image_media_id?: number | null;
    /**
     * The workspaces it's admin of, when the push read them: a workspace's
     * crew shows or drops its shield without a reload.
     */
    admin_workspace_ids?: number[];
};

/**
 * `api/admin/bots/session-messages`: the session's latest messages, and
 * the bot as the session's user sees it now (face, status line, active
 * task), so a conversation that missed pushes catches up on both.
 */
export type SessionMessagesResponse = APIResponseObject<BotMessageWithAttachments> & {
    bot?: BotUpdatedData | null;
    /**
     * The step the reply running in that session is on, as
     * `server:bot-job-update` carries it: a conversation that missed the
     * step's push replays it and keeps its thinking row's line.
     */
    step?: BotJobUpdateData | null;
    /**
     * How many replies the session still has to come (queued or being
     * written). Zero says nothing will answer there any more: a thread whose
     * last word is the user's stops waiting instead of thinking forever,
     * which is what a run that ended without a message looks like.
     */
    open_jobs?: number | null;
    /**
     * The session this one was carried into, when it was: the open
     * conversation follows it, since the bot's answer lands there.
     */
    moved_to_session_id?: number | null;
};

/**
 * `server:workspace-updated` data: a workspace's picture changed, so the
 * rail and its header show the new one.
 */
export type WorkspaceUpdatedData = {
    workspace_id: number;
    image_media_id: number | null;
};

/**
 * A model provider as the client sees it: never the key itself.
 */
export type PublicHarnessProvider = {
    id: number;
    kind: HarnessProviderKind;
    name: string;
    base_url: string;
    enabled: boolean;
    has_key: boolean;
    /**
     * A key is set in the provider's environment variable.
     */
    has_env_key: boolean;
    needs_key: boolean;
    key_env?: string;
    /**
     * The window the provider's models are given when it lists none of its
     * own (a custom provider lists ids only).
     */
    context_length?: number;
    /**
     * The generation settings its models are offered (its saved pick, else
     * its preset's or host's list). Undefined: it takes none.
     */
    parameters?: HarnessParameterKey[];
    last_synced_at?: number;
    sync_error?: string;
};

/**
 * A model a harness can be set to, for the Models settings page.
 */
export type HarnessModelOption = {
    cli?: boolean;
    id: number;
    provider_id: number;
    provider_name: string;
    slug: string;
    name: string;
    free: boolean;
    voices?: string[];
    /**
     * What the model takes, from the catalog. A provider that lists only
     * ids gets these guessed, so a model it names in a way the guesser
     * doesn't know is text only.
     */
    input_modalities?: string[];
    /**
     * The generation settings the model takes; undefined: all of them.
     */
    supported_parameters?: string[];
    /**
     * Its context window, when the catalog or its provider declares one. A
     * model with none is given `AppData.HarnessUnknownContextWindow` by
     * every run, which the picker says out loud.
     */
    context_length?: number;
    /**
     * True when the app guessed what the model takes (its provider lists
     * ids only, so `guessModelModalities` decided from the name), rather than
     * reading it from a catalog that says. The picker warns about a text
     * model picked this way: a guessed `supports_tools` is not a promise.
     */
    capabilities_guessed?: boolean;
};

/**
 * One harness on the Models settings page: its setting, the models it can
 * be set to, and what it runs on right now.
 */
/**
 * A provider a harness can be limited to.
 */
export type HarnessProviderChoice = {
    kind?: string;
    id: number;
    name: string;
};

export type HarnessOverview = {
    harness: HarnessKind;
    title: string;
    description: string;
    required: boolean;
    /**
     * Picks a free model itself when none is picked. Otherwise it isn't
     * available until one is.
     */
    automatic: boolean;
    model_id?: number;
    /**
     * The provider the harness is limited to; undefined: any.
     */
    provider_id?: number;
    /**
     * The providers with a model that can do this job.
     */
    providers: HarnessProviderChoice[];
    fallback: boolean;
    enabled: boolean;
    options: Record<string, unknown>;
    models: HarnessModelOption[];
    /**
     * The first model it would try now, if any.
     */
    current?: HarnessModelOption & { source: "pinned" | "fallback" | "auto" };
    /**
     * How many models it would try in all.
     */
    candidate_count: number;
    /**
     * On a bot's page: true while the bot uses the default for this
     * harness, and what the default runs on.
     */
    inherit?: boolean;
    default?: Pick<HarnessOverview, "enabled" | "current" | "candidate_count">;
};

/**
 * One harness's controls on the Models settings page. `model_id` null is
 * automatic.
 */
export type HarnessFormValue = {
    /**
     * On a bot's page: use the default instead of its own setting.
     */
    inherit?: boolean;
    model_id: number | null;
    provider_id: number | null;
    fallback: boolean;
    enabled: boolean;
    voice?: string;
    /**
     * Text only: the model looks at images itself when it takes them,
     * instead of the media reading harness (`textSeesImages`).
     */
    sees_images?: boolean;
    /**
     * Text only: models tried in order after the pick, before the
     * automatic picks, on any provider.
     */
    fallback_model_ids?: number[];
    /**
     * Generation settings (temperature, reasoning effort, ...), only the
     * ones the picked model takes.
     */
    params?: Record<string, number | string>;
};

export type HarnessSettingsFormObject = Partial<
    Record<HarnessKind, HarnessFormValue>
>;

/**
 * The Models settings page data, also returned by every harness API call
 * so the page updates without a reload.
 */
export type HarnessOverviewPayload = {
    providers: PublicHarnessProvider[];
    /**
     * The CLI companion is configured on this install, so Add a provider
     * offers Claude Code and Codex.
     */
    cli_available?: boolean;
    harnesses: HarnessOverview[];
};

/**
 * The install-wide part of a harness overview: what it is for and the
 * models it can pick. Every bot and workspace shares it, so the models
 * modal caches one copy per user.
 */
export type HarnessCatalog = Pick<
    HarnessOverview,
    | "harness"
    | "title"
    | "description"
    | "required"
    | "automatic"
    | "providers"
    | "models"
>;

export type HarnessCatalogPayload = {
    harnesses: HarnessCatalog[];
};

/**
 * The per-bot (or per-workspace) part of a harness overview: the setting,
 * what it runs on now, and what the default runs on.
 */
export type HarnessSettingOverview = Omit<
    HarnessOverview,
    | "title"
    | "description"
    | "required"
    | "automatic"
    | "providers"
    | "models"
> & {
    /**
     * A picked model the catalog no longer lists (its provider dropped it).
     * The merge adds it back so the form can show and keep it.
     */
    pinned_model?: HarnessModelOption;
    /**
     * The provider the setting is limited to when the catalog has no model
     * from it, so the form still shows the limit.
     */
    unavailable_provider?: HarnessProviderChoice;
};

export type BotHarnessSettingsPayload = {
    harnesses: HarnessSettingOverview[];
};

/**
 * An env as the Environment settings page sees it. `value` is sent only
 * for non-secret envs; secrets are replaced, never read back.
 */
export type PublicEnv = {
    id: number;
    key: string;
    description: string;
    paradigm: EnvParadigm;
    workspace_id: number | null;
    computer_id: number | null;
    bot_id: number | null;
    secret: boolean;
    expose_to_computers: boolean;
    value?: string;
    /**
     * An `EnvDict` key the app itself reads.
     */
    known: boolean;
};

/**
 * An env an MCP server's or browser's form can point at, from the general
 * scope: its key and description, never its value.
 */
export type EnvKeyOption = {
    key: string;
    description: string;
    secret: boolean;
};

/**
 * Somewhere envs can be set: general, or one of the user's workspaces,
 * computers or bots.
 */
/**
 * A user's personal secret for one bot (an env with paradigm \`user\`), as
 * settings pages list it: never its value.
 */
export type PersonalSecret = {
    id: number;
    key: string;
    description: string;
    bot_id: number;
    bot_name: string;
    user_id: number;
    user_name: string;
    updated_at: number;
};

/**
 * A secret a bot asked the user for (\`[secret-request:ID]\`), as its chip
 * and card show it. Never holds a value.
 */
/**
 * A bot graphic (`[graphic:ID]`) as its card and page name it. The HTML
 * itself is only ever served at `/graphics/<id>`.
 */
export type BotGraphicView = {
    id: number;
    title: string;
    version: number;
    bot_id: number;
    bot_name: string;
    workspace_id: number | null;
    session_id: number | null;
    updated_at: number;
};

/**
 * One question a bot asks the user before acting (`ask_user`).
 */
export type BotQuestionItem = {
    question: string;
    kind: BotQuestionKind;
    options: string[];
    /**
     * Whether the user may type an answer of their own ("Other").
     */
    allow_other: boolean;
};

/**
 * The user's answer to one question: the options they picked (by index)
 * and what they typed into "Other" (empty if nothing).
 */
export type BotQuestionAnswer = {
    choices: number[];
    other: string;
};

/**
 * Questions a bot asked the user (`[question:ID]`), as their chip and card
 * show them.
 */
export type BotQuestionView = {
    id: number;
    title: string;
    questions: BotQuestionItem[];
    /**
     * One per question once answered, else null.
     */
    answers: BotQuestionAnswer[] | null;
    status: BotQuestionStatus;
    bot_id: number;
    bot_name: string;
};

/**
 * Next steps a bot suggested under its answer (`[suggestion:ID]`), shown
 * as buttons that put the step in the user's input.
 */
export type BotSuggestionView = {
    id: number;
    title: string;
    steps: string[];
    bot_id: number;
    bot_name: string;
};

/**
 * A plan a bot broke complex work into (`[plan:ID]`): its steps, how far it
 * got, and what the user may do with it. The card reads it, and the run's
 * prompt carries the same shape without the bot's name.
 */
export type BotPlanView = {
    id: number;
    title: string;
    goal: string;
    steps: BotPlanStep[];
    status: BotPlanState;
    /**
     * The step being worked: the first one still pending, or null when
     * none is left.
     */
    current_step: number | null;
    finished_steps: number;
    total_steps: number;
    decided_at: number | null;
    created_at: number;
    updated_at: number;
    user_id: number;
    bot_id: number;
    bot_name: string;
    session_id: number;
    workspace_id: number | null;
};

export type BotPlanStep = {
    text: string;
    state: BotPlanStepState;
    /**
     * What a finished step produced, in the bot's words.
     */
    note: string;
};

/**
 * A bot's background process (`bot_processes`) as its user sees it; its
 * output is read on its own.
 */
export type BotProcessView = {
    id: number;
    title: string;
    command: string;
    status: BotProcessStatus;
    exit_code: number | null;
    started_at: number;
    finished_at: number | null;
    computer_name: string;
    /**
     * The workspace it was started in; null for the bot's own chat.
     */
    workspace_name: string | null;
};

/**
 * What a background process printed so far, or by its end.
 */
export type BotProcessOutput = {
    process_id: number;
    output: string;
};

/**
 * Pushed when a background process starts or ends.
 */
export type BotProcessChangedData = {
    process_id: number;
    bot_id: number;
};

/**
 * Pushed when a plan is written, moved on, or changed by the user, so every
 * open card of it reloads what it shows.
 */
export type BotPlanChangedData = {
    plan_id: number;
    session_id: number;
    bot_id: number;
};

export type SecretRequestView = {
    id: number;
    key: string;
    description: string;
    reason: string;
    status: SecretRequestStatus;
    bot_id: number;
    bot_name: string;
    /**
     * The personal secret it saved, once saved.
     */
    env_id: number | null;
};

/**
 * A secret ref (\`[secret:ID]\`) as its chip shows it before anyone asks
 * for the value: the key, and whether this viewer may reveal it.
 */
export type SecretRefView = {
    id: number;
    key: string;
    description: string;
    can_reveal: boolean;
};

export type EnvScope = {
    paradigm: EnvParadigm;
    id: number | null;
    title: string;
};

/**
 * One scope's envs, as a bot's or workspace's settings page sees them: the
 * envs set there, and whether the viewer may change them.
 */
export type ScopedEnvsPayload = {
    scope: EnvScope;
    envs: PublicEnv[];
    can_manage: boolean;
};

/**
 * What saving or removing an env answers with: the Environment page's whole
 * overview, or the one bot's or workspace's envs the settings pages show.
 */
export type EnvsMutationResult = {
    overview?: EnvsOverviewPayload;
    scoped?: ScopedEnvsPayload | null;
};

/**
 * An app setting on the Environment page: whether it's saved, or comes
 * from the server's environment instead.
 */
export type KnownEnvStatus = KnownEnv & {
    saved: boolean;
    from_process: boolean;
};

/**
 * One tool an MCP server offers, as last listed (`mcp_servers.tools_cache`).
 */
/**
 * A `browsers` row as the app reads it. Its headers never leave the server.
 */
export type BrowserRecord = {
    id: number;
    user_id: number;
    name: string;
    slug: string;
    description: string;
    url: string;
    has_headers: boolean;
    excluded_tools: string[];
    tools: McpToolInfo[];
    enabled: boolean;
    allow_routines: boolean;
    status: McpServerStatus;
    last_error: string;
    last_synced_at: number | null;
};

/**
 * One scope's browser picks, for `BrowserDefaultPicker`.
 */
export type BrowserAccessPayload = {
    browsers: Pick<BrowserRecord, "id" | "name" | "enabled" | "status">[];
    available_ids: number[];
    default_browser: number | string;
};

/**
 * A `connectors` row as the app reads it: one external app on this install
 * (Composio's Gmail, ...), and the tools a bot gets when it reaches it.
 */
export type ConnectorRecord = {
    id: number;
    provider: ConnectorProviderId;
    /**
     * The provider connection the app was read from, so its key and its
     * provider's catalog are the ones it belongs to.
     */
    connection_id: number;
    app: string;
    name: string;
    slug: string;
    description: string;
    logo: string;
    auth_config_id: string | null;
    scopes: string[];
    excluded_tools: string[];
    tools: McpToolInfo[];
    all_bots: boolean;
    enabled: boolean;
    status: ConnectorStatus;
    last_error: string;
    last_synced_at: number | null;
    user_id: number;
};

/**
 * One user's sign-in to a connector. The account itself lives at the
 * provider; this row is which of their accounts it is and what to call it.
 */
export type ConnectorAccountRecord = {
    id: number;
    connector_id: number;
    user_id: number;
    label: string;
    slug: string;
    provider_account_id: string;
    status: ConnectorAccountStatus;
    is_default: boolean;
    /**
     * Every run may use it, whoever it belongs to. Off by default: an
     * account is its owner's alone until it is given out.
     */
    all_bots: boolean;
    /**
     * The workspaces and bots it is given to, whose runs may use it too.
     */
    workspace_ids: number[];
    bot_ids: number[];
    /**
     * Who connected it, for tool descriptions when a run is using someone
     * else's account.
     */
    owner_name: string;
    connected_at: number | null;
    last_error: string;
};

/**
 * Where a connector is attached: every bot (super admin only), these
 * workspaces (super admin only), and these bots for the one user who
 * attached them there.
 */
/**
 * A router as Settings and the composer show it: a named set of one
 * connection's apps, reached through the search, schema and execute tools.
 */
export type ConnectorRouterRecord = {
    id: number;
    connection_id: number;
    name: string;
    slug: string;
    description: string;
    all_bots: boolean;
    enabled: boolean;
    user_id: number;
    apps: ConnectorRouterApp[];
    /**
     * The workspaces it is given to (the install's grant).
     */
    workspace_ids: number[];
    /**
     * The viewer's own bots it is attached to, for their runs there.
     */
    bot_ids: number[];
};

/**
 * One app in a router, or one a router may pick: a connection's app with at
 * least one connected account, as the picker lists it.
 */
export type ConnectorRouterApp = {
    id: number;
    name: string;
    slug: string;
    logo: string;
    /**
     * How many connected accounts it has, anyone's. Zero for an app a router
     * already holds whose last account went away.
     */
    accounts: number;
    /**
     * In a router: whether it uses every account a run reaches for the app
     * (as an app given directly does) or only `account_list`. Always true
     * for a choice.
     */
    all_accounts: boolean;
    /**
     * In a router: the accounts it was given for the app (empty when
     * `all_accounts`). In the choices: the app's connected accounts, anyone's,
     * so the picker can offer each one.
     */
    account_list: ConnectorRouterAccount[];
};

/**
 * One account a router uses or may use, as Settings shows it.
 */
export type ConnectorRouterAccount = {
    id: number;
    connector_id: number;
    label: string;
    owner_name: string;
    status: string;
};

export type ConnectorRoutersPayload = {
    routers: ConnectorRouterRecord[];
    /**
     * The connection's connected apps a router may pick (super admins only;
     * empty for everyone else).
     */
    choices: ConnectorRouterApp[];
};

/**
 * A router as a conversation's composer lists it for one bot and user.
 */
export type BotConnectorRouterEntry = {
    router: ConnectorRouterRecord;
    connection_name: string;
    via: "global" | "workspace" | "bot";
    /**
     * This user's own attachment to the bot, which they can take away.
     */
    removable: boolean;
};

export type ConnectorAccess = {
    connector_id: number;
    bot_ids: number[];
    workspace_ids: number[];
};

/**
 * A provider this install is connected to. Its apps are the connectors;
 * connecting it lists them, and each app is then given to bots or
 * workspaces.
 */
export type ConnectorConnectionRecord = {
    id: number;
    provider: ConnectorProviderId;
    /**
     * Shown, e.g. Composio Work: what tells two connections of the same
     * provider apart.
     */
    name: string;
    status: ConnectorStatus;
    last_error: string;
    last_synced_at: number | null;
    /**
     * Whether this connection has its own key. The key itself is never
     * returned to a page.
     */
    has_key: boolean;
    /**
     * How many apps this connection has synced.
     */
    app_count: number;
    /**
     * How many of those apps are given to anyone at all, so 1,842 of them
     * never read as 1,842 in use.
     */
    apps_given: number;
};

/**
 * The connectors page: its connections and nothing else. The apps are far
 * too many to send with it (one connection listed 1,842), so each lives on
 * its own page, a page at a time.
 */
export type ConnectorConnectionsPayload = {
    connections: ConnectorConnectionRecord[];
};

/**
 * One app the bot in a conversation reaches, and where it comes from.
 */
/**
 * An app this user could give to a bot from the composer's tools modal,
 * with the connection it came from and whether it is already there.
 */
export type AttachableConnector = {
    id: number;
    name: string;
    app: string;
    logo: string;
    connection_name: string;
    attached: boolean;
};

export type BotConnectorEntry = {
    connector: ConnectorRecord;
    /**
     * The provider connection it came from, e.g. "Composio Work".
     */
    connection_name: string;
    /**
     * The install's (`all_bots`), this workspace's, this user's own
     * attachment to the bot, or an account given to the bot or workspace.
     */
    via: "global" | "workspace" | "bot" | "account";
    /**
     * The accounts that reach here: this user's own, whatever their status,
     * and any connected account given to this bot, workspace or every bot.
     */
    accounts: ConnectorAccountRecord[];
    /**
     * Whether this user can take it off this bot: their own attachment, or
     * their own account given to this bot alone. A workspace's, the
     * install's or an account given to every bot stays.
     */
    removable: boolean;
};

/**
 * One page of a connection's apps, with the viewer's accounts for those
 * apps and where each is attached for them.
 */
export type ConnectorAppsPayload = {
    items: ConnectorRecord[];
    total: number;
    page: number;
    page_size: number;
    /**
     * What the page searched for, so the field can show it again.
     */
    query: string;
    /**
     * Which apps were asked for: all, or only the connected or unconnected
     * ones.
     */
    filter: ConnectorAppFilter;
    /**
     * How many apps each tab holds, so the tabs don't need their own read.
     */
    counts: {
        all: number;
        connected: number;
        unconnected: number;
    };
    accounts: ConnectorAccountRecord[];
    access: ConnectorAccess[];
};

/**
 * The connectors page's server props: its connections and who may attach
 * one to a workspace or to every bot (a super admin).
 */
export type ConnectorsPagePayload = {
    connections: ConnectorConnectionRecord[];
    targets: ExtensionTargets;
};

/**
 * One connection's apps page: the connection, and who may attach one of its
 * apps where. The apps themselves are read a page at a time.
 */
export type ConnectorAppsPagePayload = {
    connection: ConnectorConnectionRecord;
    targets: ExtensionTargets;
    /**
     * The bots the viewer reaches, for giving an app to their own runs
     * there.
     */
    my_bots: { id: number; name: string }[];
    /**
     * The tab the page opens on (`?tab=routers`), Apps unless asked.
     */
    tab: "apps" | "routers";
};

/**
 * A connect request as its card shows it, and as the card reads it while it
 * waits.
 */
export type ConnectorRequestPayload = {
    id: number;
    connector_id: number;
    connector_name: string;
    label: string;
    status: ConnectorRequestStatus;
    url: string;
    expires_at: number;
    /**
     * The user's account for it, once one is connected.
     */
    account: ConnectorAccountRecord | null;
};

export type McpToolInfo = {
    name: string;
    description: string;
    input_schema: Record<string, unknown>;
};

/**
 * Who gets an MCP server or custom tool: every bot, or the bots and
 * workspaces it's attached to.
 */
export type ExtensionAccess = {
    all_bots: boolean;
    bot_ids: number[];
    workspace_ids: number[];
};

/**
 * An `mcp_servers` row with its JSON read.
 */
export type McpServerRecord = {
    id: number;
    name: string;
    slug: string;
    description: string;
    transport: McpTransport;
    url: string;
    headers: Record<string, string>;
    /**
     * How the Authorization section was filled in, so editing it reads back
     * the same fields. The token itself lives in `headers`.
     */
    auth_scheme: McpAuthScheme;
    /**
     * The header an `header` scheme's token goes in, empty for the others.
     */
    auth_header: string;
    /**
     * When an `oauth` server's sign-in last got tokens; null while signed out.
     */
    oauth_signed_in_at: number | null;
    command: string;
    setup_command: string;
    env: Record<string, string>;
    excluded_tools: string[];
    tools: McpToolInfo[];
    all_bots: boolean;
    enabled: boolean;
    status: McpServerStatus;
    last_error: string;
    last_synced_at: number | null;
    /**
     * When its settings last changed (an edit or who gets it), not a run or check.
     */
    updated_at: number | null;
    /**
     * When it reached the bot of the run reading it (`botExtensionsSql`), in
     * ms; only on a run's own read.
     */
    added_at?: number | null;
};

export type CustomToolHttpConfig = {
    method: CustomToolHttpMethod;
    url: string;
    headers?: Record<string, string>;
    body?: string;
    timeout_ms?: number;
};

export type CustomToolScriptConfig = {
    language: CustomToolScriptLanguage;
    code: string;
    timeout_ms?: number;
};

export type CustomToolPromptConfig = {
    prompt: string;
};

/**
 * A `custom_tools` row with its JSON read, `config` matching its kind.
 */
export type CustomToolRecord = {
    id: number;
    name: string;
    description: string;
    parameters: Record<string, unknown>;
    all_bots: boolean;
    enabled: boolean;
    status: CustomToolStatus;
    last_error: string;
    last_checked_at: number | null;
    /**
     * When its settings last changed (an edit or who gets it), not a run or check.
     */
    updated_at: number | null;
    /**
     * When it reached the bot of the run reading it (`botExtensionsSql`), in
     * ms; only on a run's own read.
     */
    added_at?: number | null;
} & (
    | { kind: "http"; config: CustomToolHttpConfig }
    | { kind: "script"; config: CustomToolScriptConfig }
    | { kind: "prompt"; config: CustomToolPromptConfig }
);

/**
 * A `skills` row: a runbook a bot loads when it applies.
 */
export type SkillRecord = {
    id: number;
    name: string;
    slug: string;
    description: string;
    body: string;
    all_bots: boolean;
    enabled: boolean;
    /**
     * When its settings last changed (an edit or who gets it), not a run or check.
     */
    updated_at: number | null;
    /**
     * When it reached the bot of the run reading it (`botExtensionsSql`), in
     * ms; only on a run's own read.
     */
    added_at?: number | null;
};

/**
 * One env a proposed MCP server or tool sends (`extensionEnvUses`), and
 * where it's saved: `general`, or the bots and workspaces it's saved for
 * only. Nothing saved means the user has to add it.
 */
export type ExtensionProposalEnv = {
    key: string;
    where: string;
    saved_in: string[];
};

/**
 * What a proposed MCP server or tool does, as the confirm card shows it:
 * each line read from the config by the app, never from what the bot said.
 */
export type ExtensionProposalDetail = {
    label: string;
    value: string;
    /**
     * Long or code-like: shown as a block.
     */
    block?: boolean;
    /**
     * Written in markdown (a brief, a runbook, a prompt): rendered, never
     * shown raw.
     */
    markdown?: boolean;
};

/**
 * An MCP server or tool the coordinator proposed (`extension_proposals`),
 * as its chip and confirm card show it to the super admin.
 */
export type ExtensionProposalView = {
    id: number;
    kind: ExtensionProposalKind;
    /**
     * The one it changes, null for a new one.
     */
    extension_id: number | null;
    name: string;
    status: ExtensionProposalStatus;
    /**
     * Still pending, but past `expires_at`: it can't be confirmed.
     */
    expired: boolean;
    expires_at: number;
    outcome: string;
    result_id: number | null;
    /**
     * Where it sends requests from the app; null for a script or a prompt.
     */
    host: string | null;
    envs: ExtensionProposalEnv[];
    details: ExtensionProposalDetail[];
    /**
     * The bot's background check, in its own words.
     */
    research: string;
    sources: string[];
};

/**
 * A hook a bot proposed making or changing (`hook_proposals`), as its chip
 * and confirm card show it to the user it was proposed to: every detail
 * read by the app from what Confirm would save, the bot's reason beside
 * them, labelled as its own.
 */
export type HookProposalView = {
    id: number;
    action: HookProposalAction;
    /**
     * The hook it changes, null for a new one.
     */
    hook_id: number | null;
    title: string;
    bot_id: number;
    bot_name: string;
    status: ExtensionProposalStatus;
    /**
     * Still pending, but past `expires_at`: it can't be confirmed.
     */
    expired: boolean;
    expires_at: number;
    outcome: string;
    result_id: number | null;
    /**
     * Confirming makes a URL an outside service calls, shown then, once.
     */
    makes_url: boolean;
    details: ExtensionProposalDetail[];
    /**
     * Why the bot proposes it, in its own words.
     */
    reason: string;
};

/**
 * A hook proposal just decided: as it now stands, and for a new hook
 * called at a URL its token, shown this once to the user who confirmed it
 * (never stored, never told to the bot).
 */
export type HookProposalDecision = {
    view: HookProposalView;
    token?: string;
};

/**
 * A skill as the Skills settings page shows it: nothing secret in one, so
 * it's the row with who gets it instead of `all_bots`.
 */
export type PublicSkill = Omit<SkillRecord, "all_bots"> & {
    access: ExtensionAccess;
};

/**
 * An MCP server as the MCPs settings page shows it. Only super admins get
 * how it's reached (`url`, `headers`, `command`, `setup_command`, `env`).
 */
export type PublicMcpServer = Omit<
    McpServerRecord,
    "url" | "headers" | "command" | "setup_command" | "env" | "all_bots"
> & {
    access: ExtensionAccess;
    url?: string;
    headers?: Record<string, string>;
    command?: string;
    setup_command?: string;
    env?: Record<string, string>;
};

/**
 * A custom tool as the Tools settings page shows it. Only super admins get
 * its `parameters` and `config`.
 */
export type PublicCustomTool = {
    id: number;
    name: string;
    description: string;
    kind: CustomToolKind;
    enabled: boolean;
    status: CustomToolStatus;
    last_error: string;
    last_checked_at: number | null;
    updated_at: number | null;
    access: ExtensionAccess;
    parameters?: Record<string, unknown>;
    config?: CustomToolHttpConfig | CustomToolScriptConfig | CustomToolPromptConfig;
};

/**
 * The bots and workspaces an MCP server or tool can be attached to. The
 * coordinator is listed for the super admin only.
 */
export type ExtensionTargets = {
    bots: { id: number; name: string; role: string; kind: string }[];
    workspaces: { id: number; name: string }[];
    /**
     * A super admin: adds, edits and deletes, and sets "all bots".
     */
    can_edit: boolean;
};

/**
 * What a bot can be given: an MCP server, a custom tool, a skill or a
 * knowledgebase.
 */
export type BotExtensionKind = "mcp" | "tool" | "skill" | "knowledgebase";

/**
 * One MCP server, tool, skill or knowledgebase a bot has, as its settings
 * page and its chat's composer show it.
 */
export type BotExtension = {
    kind: BotExtensionKind;
    id: number;
    name: string;
    description: string;
    /**
     * One line on what it is, e.g. "HTTP request" or "Remote · 12 tools".
     */
    detail: string;
    state: "ok" | "error" | "untested";
    enabled: boolean;
    /**
     * `bot`: given to the bot, removable. `workspace`: the workspace's,
     * only while it works there.
     */
    source: "bot" | "workspace";
};

/**
 * A bot's MCP servers, tools and skills, and what can be added. Only super admins
 * and admins (the super admin alone for the coordinator) manage them.
 */
export type BotExtensionsPayload = {
    attached: BotExtension[];
    addable: { kind: BotExtensionKind; id: number; name: string }[];
    can_manage: boolean;
    /**
     * The apps this person's runs reach on the bot through connectors, so the
     * composer's tools count includes them without reading them all.
     */
    connector_count?: number;
    /**
     * The last few apps a connector account reaches here, for the composer's
     * tools button: their logo beside the spanner, so a glance says which
     * apps a message can use. Never repeats an app.
     */
    connector_apps?: ConnectorAppIcon[];
};

/**
 * One app a connector account reaches, as the composer's tools button shows
 * it.
 */
export type ConnectorAppIcon = {
    id: number;
    name: string;
    logo: string;
};

export type McpServersOverviewPayload = ExtensionTargets & {
    servers: PublicMcpServer[];
    /**
     * Set by a save that left an OAuth server signed out: the server's
     * page to finish the sign-in on, opened in a new tab.
     */
    oauth_authorization_url?: string;
};

/**
 * How many messages a session takes (Settings > General,
 * `grab-bot-session-max-messages.ts`).
 */
export type SessionLengthOverview = {
    max_messages: number;
    default_messages: number;
    max: number;
};

/**
 * The longest chat message a user may send (Settings > General,
 * `grab-bot-message-max-chars.ts`).
 */
export type MessageLengthOverview = {
    max_chars: number;
    default_chars: number;
    max: number;
};

/**
 * The biggest file one chat message (or task) may carry (Settings >
 * General, `grab-bot-attachment-max-bytes.ts`).
 */
export type AttachmentSizeOverview = {
    max_mb: number;
    default_mb: number;
    max: number;
};

/**
 * How long ended crew requests are kept, and how many one place keeps
 * (Settings > General, `grab-ask-retention.ts`).
 */
export type AskRetentionOverview = {
    keep_days: number;
    keep_days_default: number;
    keep_days_max: number;
    max_per_place: number;
    max_per_place_default: number;
    max_per_place_max: number;
};

export type HookCallRetentionOverview = {
    keep_days: number;
    default_days: number;
    max: number;
};

/**
 * How long a run's detailed trace is kept (the debug view, Settings >
 * General, `grab-bot-trace-keep-days.ts`).
 */
export type ConnectorSettingsOverview = {
    actions_per_run: number;
    default_actions_per_run: number;
    max_actions_per_run: number;
};

/**
 * Whether bots read quiet conversations for something to remember
 * (Settings > General, `grab-memory-review-setting.ts`).
 */
export type MemoryReviewSettingOverview = {
    enabled: boolean;
};

export type BotTraceRetentionOverview = {
    keep_days: number;
    default_days: number;
    max: number;
};

/**
 * How long logs are kept (Settings > General, `grab-logs-keep-days.ts`).
 */
/**
 * The extra docker networks the app's own container joins (Settings >
 * General, `syncAppNetworks`).
 */
export type AppNetworksOverview = {
    /**
     * False for a server running outside docker: the list is kept, but
     * there's no container to connect.
     */
    in_docker: boolean;
    networks: {
        name: string;
        status: AppNetworkStatus;
        message?: string;
    }[];
    /**
     * Networks the container is on that aren't in the list (the computers'
     * network, the installer's `--extra-network`): shown, never removed here.
     */
    other_networks: string[];
    /**
     * Every other network on this machine the app could join, for the
     * picker (`listJoinableNetworks`).
     */
    available_networks: string[];
    max: number;
};

export type LogRetentionOverview = {
    keep_days: number;
    default_days: number;
    max: number;
};

/**
 * The install's skill limits (Settings > General, `grab-skill-limits.ts`).
 */
/**
 * Every run limit with the code's defaults and the ranges the settings
 * page accepts (`grabRunLimitsOverview`).
 */
export type RunLimitsOverview = {
    /**
     * The limit a task run uses right now: a number, or `"unlimited"`.
     */
    task_steps: RunLimit;
    /**
     * The limit a chat reply uses right now.
     */
    reply_steps: RunLimit;
    /**
     * The limit a routine run or hook call uses right now.
     */
    unattended_run_tokens: RunLimit;
    unattended_context_tokens: RunLimit;
    unattended_steps: RunLimit;
    /**
     * The prompt tokens one run may spend right now.
     */
    run_tokens: RunLimit;
    /**
     * The working context a run keeps right now, in tokens.
     */
    context_tokens: RunLimit;
    /**
     * What each uses when the install saved nothing.
     */
    task_default: RunLimit;
    reply_default: RunLimit;
    unattended_default: RunLimit;
    run_tokens_default: RunLimit;
    context_tokens_default: RunLimit;
    /**
     * The most steps the settings page accepts.
     */
    max: number;
    /**
     * The range the settings page accepts for each token figure.
     */
    run_tokens_min: number;
    run_tokens_max: number;
    context_tokens_min: number;
    context_tokens_max: number;
    /**
     * How long a failed model rests right now, in seconds, its default and
     * the range the settings page accepts.
     */
    model_rest_seconds: RunLimit;
    model_rest_default: RunLimit;
    model_rest_min: number;
    model_rest_max: number;
};

export type SkillLimitsOverview = {
    /**
     * The longest runbook a skill may save right now.
     */
    body_max_chars: number;
    /**
     * How much of a runbook `load_skill` hands back right now.
     */
    body_shown_chars: number;
    /**
     * The longest runbook when the install saved no limit.
     */
    body_max_default: number;
    /**
     * What `load_skill` hands back when the install saved no limit.
     */
    body_shown_default: number;
    /**
     * The most the settings page accepts for either.
     */
    max: number;
};

export type SkillsOverviewPayload = ExtensionTargets & {
    skills: PublicSkill[];
    /**
     * The install's runbook limits, for the skill form's hints.
     */
    limits: SkillLimitsOverview;
};

/**
 * A `knowledgebases` row with its flags read as booleans.
 */
export type KnowledgebaseRecord = {
    id: number;
    name: string;
    description: string;
    all_bots: boolean;
    enabled: boolean;
    updated_at: number | null;
};

/**
 * A knowledgebase as its settings page lists it: who gets it and how much
 * of it is searchable. Its documents load when it's opened.
 */
export type PublicKnowledgebase = Omit<KnowledgebaseRecord, "all_bots"> & {
    access: ExtensionAccess;
    document_count: number;
    /**
     * Documents still waiting to be read, and ones that failed with
     * nothing to search.
     */
    pending_count: number;
    error_count: number;
    /**
     * Documents whose last read went wrong in any way, even ones still
     * found by their words.
     */
    warning_count: number;
    /**
     * Documents searchable by words only (no model, or it failed), or
     * embedded by another model than the install's current one: a
     * re-index fixes all three.
     */
    stale_count: number;
    size: number;
};

/**
 * One document in a knowledgebase.
 */
export type KnowledgebaseDocument = {
    id: number;
    knowledgebase_id: number;
    name: string;
    source: "file" | "text";
    /**
     * The uploaded file's private `media` row, for a file document: what
     * "Open original" loads.
     */
    media_id: number | null;
    mime_type: string;
    size: number;
    chunk_count: number;
    embedding_model: string | null;
    ingested_at: number | null;
    ingest_error: string | null;
    /**
     * Being read now: never read yet, or queued to be read again.
     */
    indexing: boolean;
    created_at: number | null;
};

/**
 * A knowledgebase's documents, and a text document's content when one is
 * opened to edit.
 */
export type KnowledgebaseDocumentsPayload = {
    knowledgebase_id: number;
    documents: KnowledgebaseDocument[];
    /**
     * The install's embedding model, to tell a document it needs
     * re-indexing.
     */
    embedding_model: string | null;
};

export type KnowledgebasesOverviewPayload = ExtensionTargets & {
    knowledgebases: PublicKnowledgebase[];
    /**
     * The install's embedding model (Settings > Models), null when none is
     * picked: then knowledgebases are searched by words only.
     */
    embedding_model: string | null;
};

export type CustomToolsOverviewPayload = ExtensionTargets & {
    tools: PublicCustomTool[];
};

/**
 * An extension bundle: what one install exports for another (Settings >
 * MCP servers, Tools, Skills, Knowledgebases). Its `config` is the shape a
 * save already takes, so nothing is written that the forms couldn't.
 */
export type ExtensionBundleKind = "mcp" | "tool" | "skill" | "knowledgebase";

export type ExtensionBundleDocument = {
    name: string;
    mime_type: string;
    text: string;
};

export type ExtensionBundleItem = {
    kind: ExtensionBundleKind;
    /**
     * What two installs call the same thing: an MCP server's slug, a tool's
     * or a knowledgebase's name, a skill's slug.
     */
    key: string;
    config: Record<string, unknown>;
    /**
     * Values the export left behind, named: a server's own keys.
     */
    redacted: string[];
    /**
     * The env keys the item's templates ask for.
     */
    env_keys: string[];
    /**
     * What the export had to leave out or cut.
     */
    notes: string[];
    documents: ExtensionBundleDocument[];
};

export type ExtensionBundle = {
    format: "cobble-extensions";
    version: 1;
    exported_at: number;
    app_version: string;
    items: ExtensionBundleItem[];
};

/**
 * What an imported item is, against what the install already has: the same
 * thing and the same settings, the same thing changed, nothing like it, or
 * a file that can't be read.
 */
export type ExtensionImportStatus = "new" | "same" | "conflict" | "invalid";

export type ExtensionImportPreviewItem = {
    /**
     * Where it sits in the bundle, which is how it's picked again when the
     * import is confirmed.
     */
    index: number;
    kind: ExtensionBundleKind;
    key: string;
    name: string;
    status: ExtensionImportStatus;
    /**
     * The row with this key, when there is one.
     */
    existing_id: number | null;
    /**
     * For a conflict: the settings that differ.
     */
    differing: string[];
    /**
     * For one that can't be imported: why.
     */
    problem: string;
    warnings: string[];
    redacted: string[];
    env_keys: string[];
    document_count: number;
    /**
     * Several rows here already have this name, so it can only go in as a
     * copy.
     */
    copy_only: boolean;
};

export type ExtensionImportPreview = {
    kind: ExtensionBundleKind;
    exported_at: number;
    app_version: string;
    counts: Record<ExtensionImportStatus, number>;
    items: ExtensionImportPreviewItem[];
    /**
     * Items of other kinds the file holds: imported from their own pages.
     */
    other_kinds: number;
};

/**
 * What to do with one previewed item: leave it, add it, replace the row it
 * matched, or add it beside it under a new name.
 */
export type ExtensionImportAction = "skip" | "add" | "overwrite" | "copy";

export type ExtensionImportDecision = {
    index: number;
    action: ExtensionImportAction;
};

export type ExtensionImportOutcome = {
    index: number;
    name: string;
    action: ExtensionImportAction;
    ok: boolean;
    msg: string;
};

/**
 * What an import did, and the page's list again, for the kind it came from.
 */
export type ExtensionImportApplyPayload =
    | { kind: "mcp"; outcomes: ExtensionImportOutcome[]; overview: McpServersOverviewPayload }
    | { kind: "tool"; outcomes: ExtensionImportOutcome[]; overview: CustomToolsOverviewPayload }
    | { kind: "skill"; outcomes: ExtensionImportOutcome[]; overview: SkillsOverviewPayload }
    | { kind: "knowledgebase"; outcomes: ExtensionImportOutcome[]; overview: KnowledgebasesOverviewPayload };

/**
 * What testing an MCP server's form returned: its tools, or why it didn't
 * connect.
 */
export type McpServerTestPayload = {
    ok: boolean;
    tools: McpToolInfo[];
    error?: string;
};

/**
 * What trying a custom tool returned, as a bot would read it.
 */
export type CustomToolTestPayload = {
    output: string;
    ok: boolean;
    /**
     * The page data, with the tool's new status.
     */
    overview: CustomToolsOverviewPayload;
};

export type EnvsOverviewPayload = {
    scopes: EnvScope[];
    envs: PublicEnv[];
    known: KnownEnvStatus[];
    /**
     * Every user's personal secrets, set from the chat.
     */
    personal: PersonalSecret[];
};

/**
 * A bot file as the chat's files modal lists it.
 */
export type PublicBotFile = {
    id: number;
    /** The media row behind it, so an attachment (`[media:]`) can name it. */
    media_id?: number;
    name: string;
    path: string;
    size: number;
    media_type: string;
    purpose: string;
    scope: string;
    owner_id: number;
    created_at: number;
    /**
     * Where the bytes are served (`/media/<media id>`, private).
     */
    url: string;
    /**
     * A smaller copy for an image (`/media/<media id>/thumbnail`), when it
     * has one: what a thumbnail loads instead of the full picture.
     */
    thumbnail_url?: string;
    /**
     * Where it sits on the data volume (`bots/3/reports/q3.md`), shown in
     * the file preview.
     */
    full_path: string;
};

/**
 * A conversation's files, with the directory's usage against its quota.
 */
export type BotFileScopesPayload = {
    files: PublicBotFile[];
    folders: { scope: string; owner_id: number; path: string }[];
    usage: { bytes: number; files: number };
    quota_bytes: number;
    quota_mb: number;
};

/**
 * One entry in a folder the files browser shows: a file or a subfolder.
 */
/**
 * One file the preview can show: its name, where its bytes are, and what
 * kind of media it is. A list of them is a preview's gallery (the images
 * of a folder or a message), stepped through with Previous and Next.
 */
export type FilePreviewItem = {
    name: string;
    url: string;
    media_type?: string | null;
    size?: number;
    /**
     * Where the file sits on the data volume (`bots/3/reports/q3.md`), or
     * its absolute path when it lives outside it. The preview shows it
     * beside the size.
     */
    full_path?: string;
};

export type StorageEntry = {
    name: string;
    /**
     * Where it is inside the volume, e.g. `seo/coderank/raw`.
     */
    path: string;
    kind: "file" | "folder";
    size: number;
    modified_at: number;
    media_type?: string;
    /**
     * The `bot_files` row that holds it, when the folder is a bot's or a
     * workspace's.
     */
    file_id?: number;
    /**
     * Where it opens: a `bot_files` row's media URL, else the browser's own
     * streaming route.
     */
    url?: string;
    /**
     * What an id folder in a computer's workspace is: the bot's, user's or
     * workspace's name.
     */
    label?: string;
    /**
     * Where it sits on the data volume (`computers/2/bots/5/notes.md`), or
     * its absolute path when the volume's root is elsewhere.
     */
    full_path?: string;
};

/**
 * One folder of the files browser: what it holds and how to get back up.
 */
export type StorageFolderPayload = {
    spec: { volume: StorageVolume; owner_id: number };
    /**
     * What the folder is called: the bot's, workspace's or computer's name.
     */
    label: string;
    /**
     * The folder asked for, inside the volume (empty at the top).
     */
    path: string;
    breadcrumbs: { name: string; href: string }[];
    entries: StorageEntry[];
    total: number;
    offset: number;
    /**
     * The folder asked for isn't on disk (a stale link, or a computer whose
     * home directory the app can't find), as opposed to an empty one.
     */
    missing?: boolean;
};

/**
 * What a database table's rows are identified by: a primary key column,
 * the rowid a table without one still has, or nothing at all (a virtual
 * table with neither).
 */
export type DatabaseTableKey = {
    kind: "rowid" | "column" | "none";
    /**
     * The primary key column's name, for `kind: "column"`.
     */
    name?: string;
};

export type DatabaseTableColumn = {
    name: string;
    /**
     * SQLite's declared type, empty when the column has none (a view or a
     * virtual table).
     */
    type: string;
    pk: boolean;
};

/**
 * How a search matches: every word somewhere in the record's text, or the
 * whole phrase somewhere in it.
 */
export type DatabaseSearchMode = "every_word" | "phrase";

/**
 * The period the usage page totals, in epoch ms.
 */
export type UsageWindow = {
    days: number;
    start: number;
    end: number;
};

/**
 * Everything the usage page shows for one window: what the install's
 * model calls spent, in total, per day, per harness and per model, with
 * the day before the window and the last seven days for comparison.
 */
export type UsageOverview = {
    window: UsageWindow;
    totals: TokenUsageSummary;
    by_harness: (TokenUsageSummary & { harness: string })[];
    days: (TokenUsageSummary & { at: number; label: string })[];
    models: (TokenUsageSummary & {
        model_slug: string;
        model_name: string | null;
        provider_name: string;
        provider_id: number | null;
        harness: string;
    })[];
    previous: TokenUsageSummary;
    week: TokenUsageSummary;
};

/**
 * One table of the database, as the database browser lists it.
 */
export type DatabaseTableSummary = {
    name: string;
    type: "table" | "virtual";
    /**
     * How many records it holds, when it could be counted.
     */
    rows: number | null;
    /**
     * What the table's pages take on disk, when SQLite can measure it.
     */
    size_bytes: number | null;
    columns: DatabaseTableColumn[];
    key: DatabaseTableKey;
};

/**
 * One value in a record, as a cell shows it. `text` is the whole value,
 * or its first `AppData.DatabaseBrowserCellMaxChars` characters when
 * `truncated` says so.
 */
export type DatabaseCell = {
    text: string;
    kind: "text" | "number" | "blob" | "null";
    truncated: boolean;
};

/**
 * One record of a table: what identifies it, and its columns' values.
 */
export type DatabaseRecord = {
    key: string | number | null;
    cells: Record<string, DatabaseCell>;
};

/**
 * One page of a table's records.
 */
export type DatabaseRecordsPayload = {
    table: DatabaseTableSummary;
    records: DatabaseRecord[];
    total: number;
    page: number;
    page_size: number;
    /**
     * The search these records answer, so the page knows whether its pager
     * counts the table or a narrowing of it.
     */
    search: string;
    mode: DatabaseSearchMode;
};

/**
 * One record, in full, for its modal.
 */
export type DatabaseRecordPayload = {
    table: DatabaseTableSummary;
    record: DatabaseRecord | null;
};

/**
 * A folder in the files browser's picker.
 */
export type StorageSpecOption = {
    spec: { volume: StorageVolume; owner_id: number };
    label: string;
};

/**
 * A worker bot's model settings page data, also returned when it saves.
 */
/**
 * A file on a chat message, as the client shows it.
 */
export type BotMessageAttachment = {
    id: number;
    name: string;
    media_type: MediaType;
    url: string;
    thumbnail_url?: string;
    /**
     * The bot file it is, when it was saved in one of the bot's folders.
     */
    file_id?: number;
    /**
     * Where it sits on the data volume (`media/1/1793027689070.pdf`).
     */
    full_path?: string;
    /**
     * Its size in bytes, when the file is on disk.
     */
    size?: number;
};

/**
 * An emoji reaction on a message, grouped by emoji.
 */
export type BotMessageReaction = {
    emoji: BotMessageReactionEmoji;
    count: number;
    /**
     * The session user reacted with it.
     */
    mine: boolean;
};

/**
 * The message a reply quotes, as the thread shows it.
 */
export type BotMessageReply = {
    id: number;
    author: "bot" | "user";
    text: string;
};

export type BotMessageWithAttachments = BUN_SQLITE_COBBLE_BOT_MESSAGES & {
    attachments?: BotMessageAttachment[];
    reactions?: BotMessageReaction[];
    reply_to?: BotMessageReply | null;
    /**
     * What the model calls behind this message spent (`token_usages`),
     * summed. Only on bot messages that took at least one call.
     */
    usage?: TokenUsageSummary | null;
    /**
     * The tracker tasks the message is about (\`task_ids\`) that the viewer
     * reaches, in order, for the chips under it. Only on bot messages that
     * name one.
     */
    tasks?: MessageTask[];
    /**
     * The kind of job behind a failure notice (\`failed_job_id\`): the
     * thread offers Retry on a failed reply. Only on failure notices whose
     * job still exists.
     */
    failed_job_kind?: BotJobKind;
};

/**
 * A tracker task linked under a bot message: enough for its chip.
 */
export type MessageTask = {
    id: number;
    title: string;
    status: string;
};

/**
 * One part of what a model call was sent, as the Context tab of the call's
 * modal reads it, in the order the model did.
 */
export type CallContextPart = {
    id: number;
    role: CallContextRole;
    /**
     * The tool's name, for its answer or its definition.
     */
    name: string | null;
    text: string | null;
    /**
     * JSON of the rest (`CallContextPartData`).
     */
    data: string | null;
};

export type MessageCallContext = {
    /**
     * Empty when none was kept: a call from before contexts were, one whose
     * context was pruned, or one past the calls a job keeps.
     */
    parts: CallContextPart[];
};

/**
 * One model call behind a message, as its details modal lists it: which
 * provider and model answered, for which harness, and what it spent.
 */
export type MessageDetailsCall = {
    id: number;
    created_at: number;
    harness: string;
    provider_id: number | null;
    provider_name: string | null;
    /**
     * The provider's kind (`HarnessProviderKinds`), while the provider
     * still exists.
     */
    provider_kind: string | null;
    model_slug: string | null;
    /**
     * The catalog's display name, while the model is still in it.
     */
    model_name: string | null;
    prompt_tokens: number;
    /**
     * Of the prompt tokens, how many the provider served from its cache.
     */
    cached_tokens: number;
    completion_tokens: number;
    cost: number | null;
    /**
     * How it was made (`token_usages.settings`); null for a call recorded
     * before settings were.
     */
    settings: HarnessCallSettings | null;
};

/**
 * The calls of one provider, model and harness, summed: what the modal's
 * "Models" list shows.
 */
export type MessageDetailsModel = TokenUsageSummary & {
    harness: string;
    provider_name: string | null;
    provider_kind: string | null;
    model_slug: string | null;
    model_name: string | null;
    /**
     * The latest call's settings: a run keeps its settings, so they are
     * the same for every call but a fallback.
     */
    settings: HarnessCallSettings | null;
};

/**
 * The queued job that produced a message, while it is kept
 * (`BotQueueRetentionDays`).
 */
export type MessageDetailsJob = {
    id: number;
    kind: string | null;
    title: string | null;
    status: string | null;
    attempts: number;
    started_at: number | null;
    finished_at: number | null;
    /**
     * How many model turns and notes it recorded (`bots_queue.steps` once cleared, plus any `bots_queue_updates` left).
     */
    steps: number;
};

/**
 * Everything known about how one bot message was generated: the job that
 * ran it, every model call it took and their totals.
 */
export type MessageDetails = {
    message_id: number;
    created_at: number | null;
    totals: TokenUsageSummary;
    models: MessageDetailsModel[];
    /**
     * The calls in the order they were made, up to
     * `AppData.MessageDetailsMaxCalls`; `totals.calls` counts them all.
     */
    calls: MessageDetailsCall[];
    /**
     * The model calls that failed, in order, up to
     * `AppData.MessageDetailsMaxCalls`; `failed_calls` counts them all.
     */
    failures: MessageDetailsFailure[];
    failed_calls: number;
    job: MessageDetailsJob | null;
};

/**
 * One model call that failed (`harness_call_failures`): which model, how
 * it was picked and what the provider said.
 */
export type MessageDetailsFailure = {
    id: number;
    created_at: number;
    harness: string;
    provider_name: string | null;
    /**
     * The provider's kind, while the provider still exists.
     */
    provider_kind: string | null;
    model_slug: string | null;
    /**
     * The catalog's display name, while the model is still in it.
     */
    model_name: string | null;
    source: "pinned" | "fallback" | "auto" | null;
    status: number | null;
    error: string;
    /**
     * Unix ms the failure benched the model (or its provider) until.
     */
    rests_until: number | null;
};

/**
 * `server:bot-reaction` data: a message's reactions changed.
 */
/**
 * A page of a session's older messages, oldest first, and whether there
 * are older still.
 */
export type OlderBotMessagesData = {
    messages: BotMessageWithAttachments[];
    has_more: boolean;
    /**
     * The session paged, and the one it carries on from (opened above it
     * next).
     */
    session: {
        id: number;
        title: string | null;
        previous_session_id: number | null;
    };
};

/**
 * One change a memory review made, as its modal shows it.
 */
export type BotMemoryUpdateEdit = MemoryEdit & {
    undone?: boolean;
};

export type BotMemoryUpdateView = {
    id: number;
    edits: BotMemoryUpdateEdit[];
};

/**
 * Pushed when a memory review saved something from a conversation, so the
 * message it ends on shows its chip.
 */
export type BotMemoryUpdatedData = {
    message_id: number;
    memory_update_id: number;
};

export type BotMessageReactionData = {
    message_id: number;
    reactions: BotMessageReaction[];
};

export type BotHarnessOverviewPayload = {
    harnesses: HarnessOverview[];
};

/**
 * A database snapshot in the bun-sqlite backups directory (`db/.backups`).
 */
export type DbBackup = {
    name: string;
    created_at: number;
    size: number;
};

/**
 * A tar.gz archive of the whole `DATA_DIR` in `BACKUP_ARCHIVE_DIR`
 * (outside the data volume), newest first. Restoring one is an offline
 * operation: the app only creates, lists and downloads them.
 */
export type DataBackup = {
    name: string;
    created_at: number;
    size: number;
};

/**
 * What a background backup run does: write a whole-data archive, restore
 * one (`restore`), or restore a database snapshot (`db_restore`). Both
 * restores end in a restart.
 */
export type DataBackupRunKind = "db_backup" | "archive" | "restore" | "db_restore" | "s3_fetch";

/**
 * The whole-data archive or restore this process last started
 * (`startDataBackupRun`), which the backups page polls while it runs.
 * `boot_id` changes when the process restarts, which is how the page
 * knows a restore finished.
 */
export type DataBackupRun = {
    status: "idle" | "running" | "done" | "failed";
    kind?: DataBackupRunKind;
    started_at?: number;
    finished_at?: number;
    /**
     * The archive written or restored.
     */
    name?: string;
    error?: string;
    /**
     * Where a finished backup was also sent (the primary S3 bucket), and why
     * it wasn't when that failed. The backup itself is good either way.
     */
    s3?: { bucket: string | null; error?: string };
    boot_id: string;
};

export type DataBackupStatus = {
    run: DataBackupRun;
    data_backups: DataBackup[];
};

/**
 * How a restore started from first-run setup is going (public, so only
 * this much). `boot_id` changes when the app restarts on the restored
 * data; once any account exists only that and `has_users` are told.
 */
export type BootstrapStatus = {
    has_users: boolean;
    boot_id: string;
    status: DataBackupRun["status"];
    error?: string;
};

export type BotVoicePayload = {
    transcription: boolean;
    speech: boolean;
};

/**
 * The text model a conversation's bot runs on now, for its header.
 */
export type BotTextModel = {
    provider_kind?: string;
    name: string;
    provider_name: string;
};

/**
 * A conversation's history, which its page loads on the client once it
 * renders (`grabConversationHistory`): the active session, its latest
 * messages, whether it has older ones, and the bot's active task in it.
 */
export type ConversationHistory = {
    session: BUN_SQLITE_COBBLE_BOT_SESSIONS;
    messages: BotMessageWithAttachments[];
    has_more: boolean;
    /**
     * The bot's active task in the session and what its job has done so
     * far.
     */
    task: BotTaskWithSteps | null;
    /**
     * The step the reply running in the session is on (a
     * `server:bot-job-update`), so a page that just loaded shows what it's
     * doing instead of only its label. Null when no reply runs there.
     */
    step?: BotJobUpdateData | null;
    /**
     * How many replies are still to come in the session (queued and being
     * written). A plan step is one of them, and it answers with no user
     * message before it, so this is what tells the thread a reply is on its
     * way and its thinking row should show.
     */
    open_jobs?: number | null;
    /**
     * The plan open in the session (\`bot_plans\`, waiting, being worked or
     * paused), so the thread's plan bar shows without another read. Null:
     * none open.
     */
    plan?: BotPlanView | null;
    /**
     * When the session shown was carried over into a newer one (it stays
     * closed, to read): that session. Null otherwise.
     */
    moved_to_session_id: number | null;
    /**
     * The user's other conversations with the bot that have a run open
     * right now, shown at the end of the thread.
     */
    active_chats?: BotActiveChat[];
    /**
     * The work this conversation handed to other bots that is still open,
     * shown at the end of the thread.
     */
    delegations?: BotDelegation[];
};

/**
 * Work a conversation handed to another bot (a crew request or a
 * hand-over, `bot_asks`) that has not ended yet (`grabSessionDelegations`):
 * who has it and whether it is still waiting on the coordinator's gate.
 */
export type BotDelegation = {
    ask_id: number;
    title: string | null;
    /**
     * `pending` is a request the coordinator hasn't passed on yet.
     */
    status: "pending" | "working";
    target_bot_id: number;
    target_name: string | null;
    target_kind: string | null;
    target_color: string | null;
    target_stone: string | null;
    target_hue: string | null;
    target_image_media_id: number | null;
    /**
     * The target's session the work runs in, when it has one.
     */
    session_id: number | null;
};

/**
 * One of the user's other conversations with a bot that has a run open
 * (`grabBotActiveChats`): where it is, which thread, what it is doing and
 * the page that opens it.
 */
export type BotActiveChat = {
    session_id: number;
    /**
     * Null for the bot's own chat.
     */
    workspace_id: number | null;
    workspace_name: string | null;
    workspace_image_media_id: number | null;
    title: string | null;
    /**
     * What the thread belongs to, when it is a routine's, a hook's or a
     * task's.
     */
    thread_kind: "routine" | "hook" | "task" | null;
    job_id: number;
    job_kind: string;
    job_title: string | null;
    /**
     * Queued, or being worked.
     */
    job_status: string;
    /**
     * The run's latest step, as `server:bot-job-update` carries it.
     */
    step: string | null;
    href: string;
};

/**
 * What `api/admin/bots/conversation-history` answers: the history, or
 * where to go instead when the user can't chat with the bot there any
 * more.
 */
/**
 * A conversation's active session for "Copy chat"
 * (`grabConversationExport`): its messages, oldest first, and the names of
 * the bots and workspaces they mention.
 */
export type ConversationExport = {
    bot_name: string;
    workspace_name: string | null;
    /**
     * Who the user messages are from.
     */
    user_name: string;
    /**
     * Null while the conversation has no session yet.
     */
    session: ConversationExportSession | null;
    messages: BotMessageWithAttachments[];
    /**
     * Only for a copy with debug logs: the runs behind each message, by
     * message id.
     */
    traces?: Record<number, BotTraceJob[]>;
    /**
     * Names by id, only for what the user reaches.
     */
    ref_names: {
        bots: Record<number, string>;
        workspaces: Record<number, string>;
    };
};

export type ConversationExportSession = {
    id: number;
    title: string | null;
    created_at: number;
};

/**
 * The session a conversation page shows (`cobble:session-shown`), told to
 * the rail so it marks it.
 */
export type ShownSession = {
    bot_id: number;
    workspace_id: number | null;
    session: BUN_SQLITE_COBBLE_BOT_SESSIONS;
};

export type ConversationHistoryPayload = {
    history?: ConversationHistory;
    redirect?: string;
};

/**
 * The crew a page lists (the rail's bots and the user's workspaces), read
 * again after the window regains focus.
 */
export type LiveCrewPayload = {
    bots: BotWithLastMessage[];
    workspaces: WorkspaceWithActivity[];
};

/**
 * `LiveCrewPayload` announced to the page's lists (`cobble:live-crew-refreshed`),
 * with the workspace it was read for: lists reading another place leave it.
 */
export type LiveCrewRefreshedDetail = LiveCrewPayload & {
    workspace_id: number | null;
};

/**
 * One build's `.bunext/public` files, downloaded by the service worker
 * before the app runs (`grabPrecacheManifest`).
 */
export type PrecacheManifest = {
    build_id: string;
    files: string[];
};

/**
 * A conversation to lead back to from settings and the rail pages: the bot
 * (as the rail draws it) and, inside a workspace, that workspace.
 */
export type LastConversation = {
    href: string;
    bot: {
        id: number;
        name: string;
        kind?: string | null;
        color?: string | null;
        stone?: string | null;
        hue?: string | null;
        image_media_id?: number | null;
    };
    workspace: {
        id: number;
        name: string;
    } | null;
};

export type PagePropsType = {
    user?: User | null;
    user_types?: BUN_SQLITE_COBBLE_USER_TYPES[] | null;
    person?: BUN_SQLITE_COBBLE_USERS_JOIN | null;
    persons?: BUN_SQLITE_COBBLE_USERS_JOIN[] | null;
    /**
     * The user a settings page manages, when it is not the session user
     * (`/admin/settings/users/<id>`).
     */
    target_person?: BUN_SQLITE_COBBLE_USERS_JOIN | null;
    /**
     * Every worker and workspace, to pick what a user reaches
     * (`grabCrewOptions`).
     */
    crew_bots?: BUN_SQLITE_COBBLE_BOTS[] | null;
    crew_workspaces?: BUN_SQLITE_COBBLE_WORKSPACES[] | null;
    /**
     * On a user's settings page: their roles in workspaces, keyed by
     * workspace id (`grabUserWorkspaceRoles`).
     */
    target_workspace_roles?: WorkspaceUserRoles | null;
    bots?: BotWithLastMessage[] | null;
    bot?: BotWithLastMessage | null;
    /**
     * The user's workspaces, for the rail.
     */
    workspaces?: WorkspaceWithActivity[] | null;
    /**
     * The workspace open now (its page or a conversation in it).
     */
    workspace?: BUN_SQLITE_COBBLE_WORKSPACES | null;
    /**
     * On a workspace's page: its bots, its computers (default first),
     * every computer the user has, and its models.
     */
    workspace_bots?: WorkspaceBot[] | null;
    /**
     * On a workspace's settings page: everyone who works in it, with their
     * role there (`grabWorkspacePeople`).
     */
    workspace_people?: WorkspacePerson[] | null;
    /**
     * Every bot the user has, for adding one to a workspace.
     */
    all_bots?: BotWithLastMessage[] | null;
    workspace_computers?: ComputerWithStatus[] | null;
    computers?: ComputerWithStatus[] | null;
    /**
     * Settings > Computers: whether an install-wide SSH key is set, and its
     * public key for display (super admins only).
     */
    ssh_key?: { set: boolean; public_key: string | null } | null;
    /**
     * A workspace's dashboard: the user's latest sessions there.
     */
    workspace_activity?: WorkspaceActivityItem[] | null;
    /**
     * A workspace's dashboard: its shared to-do list.
     */
    workspace_tasks?: TaskWithNames[] | null;
    /**
     * The computer a settings page manages, with its access.
     */
    computer?: ComputerWithStatus | null;
    computer_bots?: BotWithFace[] | null;
    computer_workspaces?: BUN_SQLITE_COBBLE_WORKSPACES[] | null;
    /**
     * Settings > Host directories: every folder on the host machine with
     * where it is mounted.
     */
    host_directories?: HostDirectoryWithLinks[] | null;
    /**
     * Settings > Storage: the buckets, the bucket name a new one gets, and
     * the bots a bucket may be given to.
     */
    s3_buckets?: PublicS3Bucket[] | null;
    s3_default_bucket_name?: string | null;
    /**
     * The primary bucket's name while one takes backups (the backups page).
     */
    s3_backup_bucket?: string | null;
    s3_bots?: { id: number; name: string }[] | null;
    /**
     * The host directories mounted in a computer.
     */
    computer_host_directories?: HostDirectoryMountView[] | null;
    /**
     * The host directories mounted in a workspace.
     */
    workspace_host_directories?: HostDirectoryMountView[] | null;
    /**
     * Settings > Services, and a computer's settings page: the services
     * kept running on computers.
     */
    services?: ServiceView[] | null;
    /**
     * Settings > Containers: every custom container.
     */
    custom_containers?: CustomContainerView[] | null;
    /**
     * The install's general envs a container may read (Settings >
     * Environment), keys and descriptions only.
     */
    container_env_keys?: { key: string; description: string }[];
    /**
     * Settings > Services: the bots a service may run as, by computer.
     */
    service_bots?: { id: number; name: string; kind: string | null }[] | null;
    workspace_harness_overview?: BotHarnessOverviewPayload | null;
    /**
     * The workspaces a bot works in, with what it has for each alone.
     */
    bot_workspaces?: BotWorkspace[] | null;
    /**
     * The open bot's computers, the one it's on first.
     */
    bot_computers?: ComputerWithStatus[] | null;
    /**
     * The routines page: every schedule the user's bots have.
     */
    cron_jobs?: CronJobWithNames[] | null;
    /**
     * The routines page: every hook the user gave their bots.
     */
    bot_hooks?: BotHookWithNames[] | null;
    environment?: string;
    has_password?: boolean;
    backups?: DbBackup[] | null;
    data_backups?: DataBackup[] | null;
    data_backup_run?: DataBackupRun | null;
    harness_overview?: HarnessOverviewPayload | null;
    bot_harness_overview?: BotHarnessOverviewPayload | null;
    envs_overview?: EnvsOverviewPayload | null;
    /**
     * The viewer's own personal secrets (the Secrets settings page).
     */
    personal_secrets?: PersonalSecret[] | null;
    browsers?: BrowserRecord[] | null;
    /**
     * Settings > Connectors: every connector, the viewer's own accounts and
     * where each is attached for them.
     */
    connectors_page?: ConnectorsPagePayload | null;
    connector_apps_page?: ConnectorAppsPagePayload | null;
    /**
     * What bots keep on disk: the per-folder quota and its usage (the
     * General settings page).
     */
    storage_quota?: {
        setting_key: string;
        quota_mb: number;
        total_bytes: number;
        total_files: number;
        folders: number;
    } | null;
    /**
     * The most one computer's workspace may hold (the General settings
     * page).
     */
    computer_workspace_quota?: {
        setting_key: string;
        quota_mb: number;
    } | null;
    /**
     * The install-wide text appended to every bot's prompt (the General
     * settings page).
     */
    system_prompt_append?: {
        setting_key: string;
        text: string;
    } | null;
    /**
     * Model turns a task, a chat reply and a routine or hook call may take,
     * the prompt tokens one run may spend and the working context it keeps,
     * with the code's defaults (the General settings page).
     */
    run_limits?: RunLimitsOverview | null;
    /**
     * The longest runbook a skill may save and how much of it a bot reads
     * at once, with the code's defaults (the General settings page).
     */
    skill_limits?: SkillLimitsOverview | null;
    /**
     * How many days hook calls are kept, with the code's default (the
     * General settings page).
     */
    hook_call_retention?: HookCallRetentionOverview | null;
    /**
     * How many days a run's detailed trace is kept (the conversation's
     * debug view), with the code's default (the General settings page).
     */
    bot_trace_retention?: BotTraceRetentionOverview | null;
    /**
     * Whether bots remember from quiet conversations (the General
     * settings page).
     */
    memory_review?: MemoryReviewSettingOverview | null;
    /**
     * How many connector actions one run may take, with the code's default
     * (the General settings page).
     */
    connector_settings?: ConnectorSettingsOverview | null;
    /**
     * How many days logs are kept, with the code's default (the General
     * settings page).
     */
    log_retention?: LogRetentionOverview | null;
    /**
     * How long ended crew requests are kept and how many one place keeps,
     * with the code's defaults (the General settings page).
     */
    ask_retention?: AskRetentionOverview | null;
    /**
     * How many messages a session takes, with the code's default (the
     * General settings page).
     */
    session_length?: SessionLengthOverview | null;
    /**
     * The longest chat message a user may send, with the code's default
     * (the General settings page).
     */
    message_length?: MessageLengthOverview | null;
    /**
     * The biggest file one chat message (or task) may carry, in MB, with
     * the code's default (the General settings page).
     */
    attachment_size?: AttachmentSizeOverview | null;
    /**
     * The build the page was rendered from (the `cobble-build` meta tag),
     * null in development. A send from an older build is refused so the
     * page reloads into the running one.
     */
    build_id?: string | null;
    /**
     * The name the install goes by as an installed app (Settings >
     * General, and the root's head tags). Empty when never named.
     */
    install_name?: string | null;
    /**
     * The icon the install goes by as an installed app (Settings >
     * General, and the root's icon links).
     */
    install_icon?: PwaInstallIcon | null;
    /**
     * The conversation this browser was last in, for the rail's way back
     * on settings and the rail pages. Only on those pages, and only while
     * the user still reaches it.
     */
    last_conversation?: LastConversation | null;
    /**
     * The release the server is running, for the General settings page.
     */
    running_version?: RunningVersion | null;
    /**
     * On `/admin/settings/general/<section>`: the one group of General
     * settings the page shows, with its live values.
     */
    general_section?: GeneralSettingsSectionValues | null;
    push_overview?: PushOverview | null;
    mcps_overview?: McpServersOverviewPayload | null;
    tools_overview?: CustomToolsOverviewPayload | null;
    skills_overview?: SkillsOverviewPayload | null;
    knowledgebases_overview?: KnowledgebasesOverviewPayload | null;
    bot_extensions?: BotExtensionsPayload | null;
    /**
     * The files browser's folders (a user's own crew and media, and what a
     * super admin may open) and the folder it is showing.
     */
    storage_folders?: StorageSpecOption[] | null;
    storage_folder?: StorageFolderPayload | null;
    /**
     * The database browser's tables (super admin only) and the first page
     * of the one it is showing.
     */
    database_tables?: DatabaseTableSummary[] | null;
    database_records?: DatabaseRecordsPayload | null;
    /**
     * What the install's models spent, on the usage page (crew managers
     * only).
     */
    usage?: UsageOverview | null;
    /**
     * The open conversation's files (a bot's own, or a workspace's shared
     * ones), for the files modal and the chips that name one.
     */
    bot_files?: BotFileScopesPayload | null;
    /**
     * On a graphic's own page: the graphic (never its HTML).
     */
    graphic?: BotGraphicView | null;
    /**
     * Whether the open conversation's mic (transcription) and read-aloud
     * (speech) are turned on for the bot there.
     */
    bot_voice?: BotVoicePayload | null;
    /**
     * Whether the user has added a browser of their own; the composer's
     * Browser button shows only then.
     */
    has_browsers?: boolean | null;
    /**
     * The longest message the open conversation's composer may send, in
     * characters (`grabBotMessageMaxChars`).
     */
    message_max_chars?: number | null;
    /**
     * The biggest file one chat message may carry, in bytes; checked by
     * the composer before an upload, and again by the server.
     */
    attachment_max_bytes?: number | null;
    /**
     * The crew request the bot is answering here right now, so the thread
     * says what it's working on while the answer runs in a hidden session.
     */
    answer_ask?: {
        ask_id: number;
        title: string | null;
        requester_name: string | null;
        session_id: number | null;
        workspace_id: number | null;
        workspace_name: string | null;
    } | null;
    /**
     * The open conversation's text model (its header). The full model
     * settings load when the models modal opens.
     */
    bot_text_model?: BotTextModel | null;
    workspace_extensions?: BotExtensionsPayload | null;
    /**
     * The bot's own envs, or a workspace's (its settings page). Only a
     * super admin gets them: envs are theirs to set.
     */
    bot_envs?: ScopedEnvsPayload | null;
    workspace_envs?: ScopedEnvsPayload | null;
    envs?: {
        GOOGLE_CLIENT_ID?: string;
        R2_PUBLIC_DOMAIN?: string;
        PAYSTACK_PUBLIC_KEY?: string;
    };
    url?: BunextPageModuleServerReturnURLObject;
};

export type AppContextObject = {
    SITE_DATA: SITE_DATA_TYPE;
    user: User | null;
    user_types: BUN_SQLITE_COBBLE_USER_TYPES[] | null;
    appState: AppStateObject;
    setAppState: React.Dispatch<React.SetStateAction<AppStateObject>>;
    refresh?: number;
    setRefresh?: React.Dispatch<React.SetStateAction<number>>;
    pageData?: any;
    pageProps?: PagePropsType;
    query?: PageQueryObject | null;
};

export type AppDataObject = {};

export type AppStateObject = {
    data?: AppDataObject;
    likes?: string[] | null;
    currency?: CurrencyObjectType;
    fonts?: any;
    setOpenLoginModal?: React.Dispatch<React.SetStateAction<boolean>>;
    setOpenSignUpModal?: React.Dispatch<React.SetStateAction<boolean>>;
};

export type CurrencyObjectType = {
    symbol: string;
    code: string;
    multiplier?: number;
    icon?: string;
    country?: string;
    countryCode?: string;
} | null;

export type SITE_DATA_TYPE = {
    siteName?: string;
    siteSlug?: string;
    siteUrl?: string;
    currency?: CurrencyObjectType;
    currencyOptions?: CurrencyObjectType[];
    standardShippingCostInUsd?: number;
};

export type DSQL_RESPONSE = {
    success: boolean;
    payload?: Object[] | string | any[] | { error: string } | null;
};

export type DSQL_POST_QUERY_OBJECT = {
    action: string;
    table: string;
    data?: object;
    identifierColumnName?: string;
    identifierValue?: string;
    duplicateColumnName?: string;
    duplicateColumnValue?: string;
    update?: boolean;
};

export type AppApiRes = {
    success?: boolean;
    payload?: any;
    result?: any;
    msg?: string;
};

export type GithubUserObject = {
    login: string;
    id: 1;
    node_id: string;
    avatar_url: string;
    gravatar_id: string;
    url: string;
    html_url: string;
    followers_url: string;
    following_url: string;
    gists_url: string;
    starred_url: string;
    subscriptions_url: string;
    organizations_url: string;
    repos_url: string;
    events_url: string;
    received_events_url: string;
    type: string;
    site_admin: boolean;
    name: string;
    company: string;
    blog: string;
    location: string;
    email: string;
    hireable: boolean;
    bio: string;
    twitter_username: string;
    public_repos: 2;
    public_gists: 1;
    followers: 20;
    following: 0;
    created_at: string;
    updated_at: string;
    private_gists: 81;
    total_private_repos: 100;
    owned_private_repos: 100;
    disk_usage: 10000;
    collaborators: 8;
    two_factor_authentication: boolean;
    plan: {
        name: string;
        space: 400;
        private_repos: 20;
        collaborators: 0;
    };
};

export type FileBase64Object = {
    fileBase64: string;
    fileBase64Full: string;
    fileName: string;
    fileSize: number;
    fileType: string;
};

export type UserType = (typeof UserTypes)[number]["value"];

export const WebSocketEvents = [
    "resource",
    "error",
    "update",
    "ready",
    "message",
    "url",
    "success",

    /**
     * # Client Events
     * @description Events sent from Client to Server
     */
    "client:ping",

    /**
     * # Server Events
     * @description Events sent from Server to Client
     */
    "server:pong",
    /**
     * A new message in one of the user's bot conversations (`data`: the
     * `bot_messages` row)
     */
    "server:bot-message",
    /**
     * A session in one of the user's bot conversations started, was named
     * or otherwise changed (`data`: `BotSessionChangedData`)
     */
    "server:bot-session",
    /**
     * A bot joined the crew or one of the user's workspaces (`data`:
     * `BotCreatedData`)
     */
    "server:bot-created",
    /**
     * A bot the user could see was deleted (`data`: `BotRemovedData`)
     */
    "server:bot-removed",
    /**
     * A bot's face or status line changed (`data`: `BotUpdatedData`)
     */
    "server:bot-updated",
    /**
     * A workspace the user can see was created (`data`:
     * `WorkspaceCreatedData`)
     */
    "server:workspace-created",
    /**
     * A workspace the user could see was deleted (`data`:
     * `WorkspaceRemovedData`)
     */
    "server:workspace-removed",
    /**
     * A workspace the user can see changed (`data`: `WorkspaceUpdatedData`)
     */
    "server:workspace-updated",
    /**
     * A message's emoji reactions changed (`data`: `BotMessageReactionData`)
     */
    "server:bot-reaction",
    /**
     * A memory review saved something from a conversation (`data`:
     * `BotMemoryUpdatedData`)
     */
    "server:bot-memory-updated",
    /**
     * A running job took a step (`data`: `BotJobUpdateData`)
     */
    "server:bot-job-update",
    /**
     * A running job kept a trace entry for the debug view (`data`:
     * `BotTraceData`)
     */
    "server:bot-trace",
    /**
     * A plan a bot wrote was created, moved on a step, or changed by the
     * user (`data`: `BotPlanChangedData`)
     */
    "server:bot-plan",
    /**
     * One of the user's background processes started or ended (`data`:
     * `BotProcessChangedData`)
     */
    "server:bot-process",
    /**
     * A call to one of the user's hooks came in or changed (`data`:
     * `{ hook_id }`)
     */
    "server:hook-call-updated",
    /**
     * A computer's container changed state, e.g. finished setting up
     * (`data`: `ComputerWithStatus`)
     */
    "server:computer-updated",
] as const;

export type WebSocketDataType = {
    event: (typeof WebSocketEvents)[number];
    data?: any;
    error?: string;
    message?: string;
};

export type WebsocketRoomType = (typeof WebsocketRooms)[number]["value"];

export type UserAssignmentFnParams = {
    actor_user_types?: BUN_SQLITE_COBBLE_USER_TYPES[] | null;
    target_user_type: UserType;
    target_user_types?: UserType[];
    action: "assign" | "delete";
    assignment_matrix?: UserTypeAssignmentMatrixType;
    deletion_matrix?: UserTypeAssignmentMatrixType;
    debug?: boolean;
};

export type UserTypeAssignmentRules = {
    all?: boolean;
    same_as?: UserType;
    allowed_targets?: UserType[];
    excluded_targets?: UserType[];
};

export type UserTypeAssignmentEntry = {
    allowed_actors?:
        | UserType[]
        | Partial<Record<UserType, UserTypeAssignmentRules>>;
    excluded_targets?: UserType[];
};

export type UserTypeAssignmentMatrixType = Record<
    UserType,
    UserTypeAssignmentEntry
>;

/**
 * The type-matrix shapes, for any set of types (`BotTypeAssignmentMatrix`,
 * `BotTypeTargetMatrix`). Actors may be user types or bot types.
 */
export type TypeAssignmentRules<A extends string = string> = {
    all?: boolean;
    same_as?: A;
    allowed_targets?: string[];
    excluded_targets?: string[];
};

export type TypeAssignmentEntry<A extends string = string> = {
    allowed_actors?: A[] | Partial<Record<A, TypeAssignmentRules<A>>>;
    excluded_targets?: string[];
};

export type TypeAssignmentMatrixType<
    T extends string,
    A extends string = string,
> = Record<T, TypeAssignmentEntry<A>>;

export type BotType = (typeof BotTypes)[number]["value"];

/**
 * What a bot is where it works: its kind, or a type it holds there.
 */
export type BotRole = BotKind | BotType;

export type BotPermission = (typeof BotPermissions)[number]["value"];

export type LoginFormObject = {
    username_or_email?: string;
    password?: string;
};

export type SignupFormObject = {
    first_name?: string;
    last_name?: string;
    username?: string;
    email?: string;
    password?: string;
    confirm_password?: string;
};

export type PasswordFormObject = {
    current_password?: string;
    new_password?: string;
    confirm_password?: string;
};

export type ContactFormObject = {
    name?: string;
    email?: string;
    subject?: string;
    message?: string;
};

export type ApiReqParams<
    T extends BUN_SQLITE_COBBLE_ALL_TYPEDEFS = BUN_SQLITE_COBBLE_ALL_TYPEDEFS,
> = {
    login?: {
        email?: string;
        email_or_username?: string;
        password?: string;
    };
    signup?: {
        first_name?: string;
        last_name?: string;
        username?: string;
        email?: string;
        password?: string;
    };
    password_update?: {
        current_password?: string;
        new_password?: string;
    };
    new_password?: string;
    google_token?: string;
    contact?: {
        name?: string;
        email?: string;
        subject?: string;
        message?: string;
    };
    image_url?: string;
    sql_query?: ServerQueryParam<T>;
    sql_select_params?: any;
    sql_insert_params?: any;
    count?: boolean;
    insert_data?: BUN_SQLITE_COBBLE_ALL_TYPEDEFS[];
    update_data?: BUN_SQLITE_COBBLE_ALL_TYPEDEFS;
    update_on_duplicate?: boolean;
    user_id?: string | number | null;
    dependent_id?: string | number | null;

    media_base_64?: string;
    media_base_64_data_url?: string;
    media_paradigms?: MediaParadigmType[];
    media_paradigm?: MediaParadigmType;
    media_type?: (typeof MediaTypes)[number]["value"];
    media_name?: string;

    is_media_primary?: boolean;
    reauth?: boolean;
    search_terms?: string[];
    amount?: number;
    id?: string | number;
    ids?: (string | number)[];
    paystack_payment_reference?: string;
    target_user_type?: UserType;
    page?: number;
    /**
     * Search Terms
     */
    search_term_first_name?: string | string[];
    search_term_last_name?: string | string[];
    search_term_email?: string | string[];
    search_term_id?: string | string[];
    search_term_user_type?: string | string[];

    text?: string;
    media?: BUN_SQLITE_COBBLE_MEDIA;
    backup_name?: string;
};

export type GoogleCredentialResponse = {
    credential?: string;
};

export type GoogleWindow = globalThis.Window & {
    google?: {
        accounts?: {
            id?: {
                initialize: (params: {
                    client_id: string;
                    callback: (response: GoogleCredentialResponse) => void;
                }) => void;
                renderButton: (
                    parent: HTMLElement,
                    options: Record<string, string | number | boolean>,
                ) => void;
            };
        };
    };
};

export type UserAuthReturn = {
    success: boolean;
    msg?: string;
    user?: User | null;
    user_types?: BUN_SQLITE_COBBLE_USER_TYPES[] | null;
};

export type SQLInsertGenValueType =
    | string
    | number
    | Float32Array<ArrayBuffer>
    | Buffer<ArrayBuffer>
    | null;

export type MediaType = (typeof MediaTypes)[number]["value"];
export type MediaParadigm = (typeof MediaParadigms)[number]["value"];

export type TableType = (typeof BunSQLiteTables)[number];

export type AdminCrudAPIParams = {
    table: TableType;
    id?: string | number;
    user: User;
    user_types: BUN_SQLITE_COBBLE_USER_TYPES[];
    body?: ApiReqParams;
    query?: ApiReqParams;
    req: Request;
};

export type ClientAdminCrudParams<
    T extends BUN_SQLITE_COBBLE_ALL_TYPEDEFS = BUN_SQLITE_COBBLE_ALL_TYPEDEFS,
> = {
    action: "get" | "insert" | "update" | "delete";
    table: TableType;
    id?: string | number;
    sql_query?: ServerQueryParam<T>;
    sql_select_params?: any;
    sql_insert_params?: any;
    count?: boolean;
    insert_data?: T[];
    update_data?: T;
    update_on_duplicate?: boolean;
    request_query?: ApiReqParams<T>;
    request_body?: ApiReqParams<T>;
};

export type AdminFetchParams<T extends {} = BUN_SQLITE_COBBLE_ALL_TYPEDEFS> = {
    url: string;
    query?: ApiReqParams<T>;
    body?: ApiReqParams<T>;
    method?: "PUT" | "DELETE" | "POST" | "GET";
};

export type UserFormObject = BUN_SQLITE_COBBLE_USERS & {
    user_types?: UserType[];
    password?: string;
    confirm_password?: string;
};

export type PageQueryObject = {
    user_id?: string;
    bot_id?: string;
    /**
     * A General settings group's page (`/admin/settings/general/<section>`).
     */
    section?: string;
    workspace_id?: string;
    computer_id?: string;
    /**
     * One connection's apps page (`/admin/settings/connectors/<connector_id>`).
     */
    connector_id?: string;
    event_id?: string;
    user_type?: UserType;
};

export type MediaParadigmType = (typeof MediaParadigms)[number]["value"];

export type AddEventFormMediaObject = BUN_SQLITE_COBBLE_MEDIA &
    ImageInputToBase64FunctionReturn;

export type MediaDataType =
    | Blob
    | File
    | NodeJS.TypedArray
    | ArrayBufferLike
    | string
    | Bun.BlobPart[]
    | Bun.Archive
    | ReadableStream
    | Request
    | Response;

export type FeatureItem = {
    Icon: LucideIcon;
    title: string;
    description: string;
};

/**
 * One device with push notifications on, as Settings lists it. Never the
 * endpoint: that is a capability URL held by the browser.
 */
export type PushDeviceOverview = {
    id: number;
    device: string;
    created_at: number;
    last_used_at: number;
    last_error: string | null;
};

export type PushOverview = {
    /**
     * The install's VAPID public key, which a subscribing browser needs.
     */
    public_key: string | null;
    subscriptions: PushDeviceOverview[];
};


/**
 * A service (`services`) as Settings, a computer's page and the bots'
 * tools show it: the row with the names of where it runs and how other
 * containers reach it.
 */
export type ServiceView = {
    id: number;
    name: string;
    description: string;
    computer_id: number;
    computer_name: string;
    /**
     * The computer's hostname on the docker network, null for one with
     * no container.
     */
    computer_hostname: string | null;
    /**
     * The bot whose account it runs as; null runs as the computer's main
     * user.
     */
    bot_id: number | null;
    bot_name: string | null;
    bot_kind: string | null;
    workspace_id: number | null;
    workspace_name: string | null;
    /**
     * Whose account it runs as, in words: `cb-<bot>` or the main user.
     */
    runs_as: string;
    command: string;
    dir: string;
    port: number | null;
    /**
     * `<computer hostname>:<port>`, how another container on the network
     * reaches it; null without a port.
     */
    address: string | null;
    health_check: ServiceHealthCheck;
    health_target: string;
    health_timeout_seconds: number;
    health_failures: number;
    restart_policy: ServiceRestartPolicy;
    enabled: boolean;
    status: ServiceStatus;
    pid: number | null;
    started_at: number | null;
    checked_at: number | null;
    healthy_at: number | null;
    exit_code: number | null;
    restart_count: number;
    health_output: string | null;
    last_error: string | null;
    user_id: number | null;
};

/**
 * A custom container (`custom_containers`) as Settings and the bots'
 * tools show it. Its env's values only reach the super admin's edit form
 * (`env`); everyone else gets its keys.
 */
export type CustomContainerView = {
    id: number;
    name: string;
    slug: string;
    description: string;
    source: CustomContainerSource;
    /**
     * The image it runs: pulled, or the tag the app builds its Dockerfile
     * under.
     */
    image: string;
    dockerfile: string;
    /** The end of its last build's output (a Dockerfile only). */
    build_log: string;
    command: string;
    /**
     * Its variables and the Settings > Environment keys their values come
     * from. Never values.
     */
    env: CustomContainerEnvRef[];
    port: number | null;
    /**
     * `<slug>:<port>` (or the slug alone), how computers reach it.
     */
    address: string;
    volumes: CustomContainerVolume[];
    published_ports: string[];
    restart_policy: CustomContainerRestartPolicy;
    health_command: string;
    health_interval_seconds: number;
    health_retries: number;
    restart_unhealthy: boolean;
    cpus: number;
    memory_mb: number;
    enabled: boolean;
    status: CustomContainerStatus;
    ip_address: string | null;
    restart_count: number;
    started_at: number | null;
    checked_at: number | null;
    last_error: string | null;
};

/**
 * A worker's request to the coordinator (`coordinator_requests`), as its
 * card shows it to the user it was made for and to the super admin, who
 * alone decides it.
 */
export type CoordinatorRequestView = {
    id: number;
    title: string;
    request: string;
    reason: string;
    status: CoordinatorRequestStatus;
    expired: boolean;
    expires_at: number;
    /**
     * How it ended: the coordinator's note, the rejection, or why it failed.
     */
    answer: string;
    bot_id: number;
    bot_name: string;
    /**
     * Whom the worker was working for, where, and on which computer, read
     * by the app: the card's facts beside the bot's own words.
     */
    user_name: string;
    workspace_name: string | null;
    computer_name: string | null;
    /**
     * Only the super admin approves or rejects one.
     */
    can_decide: boolean;
    created_at: number;
};

/**
 * A service or container a bot proposed (`infra_proposals`), as its card
 * shows it to the user it was proposed to.
 */
export type InfraProposalView = {
    id: number;
    kind: InfraProposalKind;
    action: InfraProposalAction;
    target_id: number | null;
    name: string;
    bot_id: number;
    bot_name: string;
    status: ExtensionProposalStatus;
    expired: boolean;
    expires_at: number;
    outcome: string;
    result_id: number | null;
    details: ExtensionProposalDetail[];
    /**
     * Who may confirm it, in words, e.g. "a crew manager".
     */
    confirmer: string;
    /**
     * Whether the user reading it may confirm it.
     */
    can_confirm: boolean;
    reason: string;
};

/**
 * A bucket as the settings page and the bots' tools see it: everything but
 * the secret key, which never leaves the server.
 */
export type PublicS3Bucket = {
    id: number;
    title: string;
    provider: import("@/src/dict/s3-dict").S3Provider;
    endpoint: string;
    region: string;
    bucket: string;
    access_key_id: string;
    is_primary: boolean;
    enabled: boolean;
    backups_enabled: boolean;
    backups_keep: number;
    move_status: import("@/src/dict/s3-dict").S3MoveStatus;
    /**
     * The new name while a rename is copying or failed; `bucket` is still
     * the live one.
     */
    move_to: string | null;
    move_error: string | null;
    created_at?: number;
    updated_at?: number;
    bots: { id: number; name: string }[];
    workspaces: { id: number; name: string }[];
};
