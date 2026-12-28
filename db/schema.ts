import { LogCategories } from "@/src/dict/log-categories";
import { BotTypes } from "@/src/dict/bot-types-dict";
import { MediaParadigms, MediaTypes } from "@/src/dict/media-dict";
import { KnowledgebaseDocumentSources } from "@/src/dict/knowledgebase-dict";
import {
    BotFaces,
    BotHues,
    BotKinds,
    BotMessageAuthors,
    BotSessionStatuses,
    BotStoneShapes,
    BotTaskStatuses,
    BotTaskStepStates,
} from "@/src/dict/bot-dict";
import {
    ComputerConnections,
    ComputerKinds,
    ContainerPurposes,
    ContainerStatuses,
    SshBrowserStates,
} from "@/src/dict/computer-dict";
import { Harnesses } from "@/src/dict/harness-dict";
import { HarnessProviderKinds } from "@/src/dict/harness-provider-dict";
import { BotJobKinds, BotJobUpdateKinds } from "@/src/dict/bot-queue-dict";
import { BotTraceKinds } from "@/src/dict/bot-trace-dict";
import { CallContextRoles } from "@/src/dict/call-context-dict";
import { AppData } from "@/src/data/app-data";
import { S3MoveStatuses, S3ProviderValues } from "@/src/dict/s3-dict";
import {
    BotHookEventStatuses,
    BotHookSignatureFormats,
    BotHookSources,
    HookProposalActions,
} from "@/src/dict/bot-hook-dict";
import { ExtensionProposalStatuses } from "@/src/dict/extension-proposal-dict";
import { InstallRequestStatuses } from "@/src/dict/install-request-dict";
import { BotProcessStatuses, BotProcessStoppers } from "@/src/dict/bot-process-dict";
import { CoordinatorRequestStatuses } from "@/src/dict/coordinator-request-dict";
import {
    ConnectorAccountStatuses,
    ConnectorProviders,
    ConnectorRequestStatuses,
    ConnectorStatuses,
} from "@/src/dict/connector-dict";
import { HostDirectoryAccesses } from "@/src/dict/host-directory-dict";
import { ServiceHealthChecks, ServiceRestartPolicies, ServiceStatuses } from "@/src/dict/service-dict";
import { CustomContainerRestartPolicies, CustomContainerSources, CustomContainerStatuses } from "@/src/dict/custom-container-dict";
import { InfraProposalActions, InfraProposalKinds } from "@/src/dict/infra-proposal-dict";
import {
    BotFilePurposes,
    BotFileScopes,
    BotFileSources,
} from "@/src/dict/bot-file-dict";
import type { BUN_SQLITE_DatabaseSchemaType } from "@moduletrace/bun-sqlite/types";
import { EnvParadigms, SecretRequestStatuses } from "@/src/dict/env-dict";
import { BotQuestionStatuses } from "@/src/dict/bot-question-dict";
import { BotPlanStates } from "@/src/dict/bot-plan-dict";
import { McpAuthSchemes, McpServerStatuses, McpTransports } from "@/src/dict/mcp-dict";
import {
    CustomToolKinds,
    CustomToolStatuses,
} from "@/src/dict/custom-tool-dict";
import { AskKinds, AskStatuses } from "@/src/dict/ask-dict";
import {
    TaskAuthors,
    TaskMediaKinds,
    TaskOrigins,
    TaskStatuses,
} from "@/src/dict/task-dict";

const schema: BUN_SQLITE_DatabaseSchemaType = {
    tables: [
        {
            tableName: "users",
            fields: [
                {
                    fieldName: "first_name",
                    dataType: "TEXT",
                },
                {
                    fieldName: "last_name",
                    dataType: "TEXT",
                },
                {
                    fieldName: "email",
                    dataType: "TEXT",
                    unique: true,
                },
                {
                    fieldName: "username",
                    dataType: "TEXT",
                    unique: true,
                },
                {
                    fieldName: "bio",
                    dataType: "TEXT",
                    html: true,
                },
                {
                    fieldName: "archived",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
            ],
        },
        {
            tableName: "user_types",
            fields: [
                {
                    fieldName: "user_id",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "user_type",
                    dataType: "TEXT",
                },
            ],
            indexes: [
                {
                    indexName: "idx_user_types_user_id_user_type",
                    indexTableFields: ["user_id", "user_type"],
                },
            ],
        },
        {
            tableName: "sso_login_codes",
            fields: [
                {
                    fieldName: "user_id",
                    dataType: "INTEGER",
                    unique: true,
                },
                {
                    fieldName: "code",
                    dataType: "TEXT",
                },
            ],
        },
        {
            tableName: "user_passwords",
            fields: [
                {
                    fieldName: "user_id",
                    dataType: "INTEGER",
                    unique: true,
                },
                {
                    fieldName: "password_hash",
                    dataType: "TEXT",
                },
            ],
        },
        {
            tableName: "media",
            fields: [
                {
                    fieldName: "user_id",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "title",
                    dataType: "TEXT",
                },
                {
                    fieldName: "description",
                    dataType: "TEXT",
                },
                {
                    fieldName: "summary",
                    dataType: "TEXT",
                },
                {
                    fieldName: "media_type",
                    dataType: "TEXT",
                    options: MediaTypes.map((it) => it.value),
                },
                {
                    fieldName: "media_write_path",
                    dataType: "TEXT",
                },
                {
                    fieldName: "media_thumbnail_write_path",
                    dataType: "TEXT",
                },
                {
                    fieldName: "mime_type",
                    dataType: "TEXT",
                },
                {
                    fieldName: "text_content",
                    dataType: "TEXT",
                    fieldDescription: `For text content only. Raw binary text is not allowed.`,
                },
                {
                    fieldName: "is_primary",
                    dataType: "INTEGER",
                    options: [0, 1],
                },
                {
                    fieldName: "is_rag_ingested",
                    dataType: "INTEGER",
                    options: [0, 1],
                },
                {
                    fieldName: "archived",
                    dataType: "INTEGER",
                    options: [0, 1],
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_user_per_primary_profile_image",
                    constraintName: "One User per primary profile image",
                    constraintTableFields: [
                        { value: "user_id" },
                        { value: "is_primary" },
                    ],
                },
            ],
        },
        {
            tableName: "media_paradigms",
            fields: [
                {
                    fieldName: "media_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "media",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "media_paradigm_media_fk",
                    },
                },
                {
                    fieldName: "media_paradigm",
                    dataType: "TEXT",
                    options: MediaParadigms.map((mp) => mp.value),
                },
            ],
            indexes: [
                {
                    indexName: "idx_media_paradigms_media_id",
                    indexTableFields: ["media_id"],
                },
            ],
        },
        {
            tableName: "bots",
            fields: [
                {
                    fieldName: "user_id",
                    fieldDescription: `Who created the bot. Not a foreign key, and not access: bots belong to the install, reached through \`bot_users\` and \`workspace_users\``,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "name",
                    dataType: "TEXT",
                },
                {
                    fieldName: "kind",
                    fieldDescription: `Worker or the one coordinator (which only the super admin sees and reaches). \`bot_types\` add to it`,
                    dataType: "TEXT",
                    options: BotKinds.map((bk) => bk.value),
                    defaultValue: "worker",
                },
                {
                    fieldName: "color",
                    fieldDescription: `The bot's identity colour, a \`#rrggbb\` string. Null for the coordinator, which stays hue-less`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "stone",
                    fieldDescription: `Which flat-cut stone the bot renders in its colour. The shape no longer follows the colour`,
                    dataType: "TEXT",
                    options: BotStoneShapes.map((bs) => bs.value),
                    defaultValue: "ember",
                },
                {
                    fieldName: "hue",
                    fieldDescription: `Historical: the palette hue from before \`color\` and \`stone\`. Only read as a fallback for a bot saved before them, and backfilled by \`move-bot-colour-to-owners\``,
                    dataType: "TEXT",
                    options: BotHues.map((bh) => bh.value),
                },
                {
                    fieldName: "role",
                    fieldDescription: `The bot's job in one line. Null for the coordinator`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "system_prompt",
                    fieldDescription: `The bot's core instructions, in markdown. The bot can rewrite it`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "memory",
                    fieldDescription: `What the bot must always remember, in markdown, the same for every user it works with: never about one user (that's \`bot_user_memories\`). The bot keeps it up to date`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "computer_id",
                    fieldDescription: `The computer the bot works on in its own chat. Not a foreign key: null, or a computer it lost access to, means its main one. In a workspace it works on the workspace's computer`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "image_media_id",
                    fieldDescription: `A custom picture (a private \`media\` row, paradigm \`bot-image\`) shown instead of the stone. The hue still applies. Not a foreign key: a missing row means the stone`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bots_user_id",
                    indexTableFields: ["user_id"],
                },
            ],
        },
        {
            tableName: "bot_asks",
            tableDescription: `One worker's request to another, for one user: the brief the coordinator reviewed, its decision, the asked bot's run there and the answer sent back. Each bot's part is its session (\`bot_sessions.ask_id\`, status \`ask\`), which holds its messages and jobs`,
            fields: [
                {
                    fieldName: "user_id",
                    fieldDescription: `The user the work is for: only they see the room, and every run in it works with their memory and reach`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "ask_user_fk",
                    },
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The workspace the request was made in, where the run works and only its members can be asked. Null: the asking bot's own chat`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "ask_workspace_fk",
                    },
                },
                {
                    fieldName: "requester_bot_id",
                    fieldDescription: `The worker that asked. Not a foreign key, so the record outlives it`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "target_bot_id",
                    fieldDescription: `The bot that is asked: the one the asking bot named, or the one the coordinator redirected it to. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "origin_session_id",
                    fieldDescription: `The asking bot's session the request came from: the outcome goes back there and wakes it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "parent_ask_id",
                    fieldDescription: `The ask the asking bot was itself working on when it asked (a nested request). Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "requester_job_id",
                    fieldDescription: `The asking bot's run that made the request, so stopping that run ends this request and no other ask from the same conversation. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "title",
                    fieldDescription: `A short label for the request`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "request",
                    fieldDescription: `What the asking bot needs, in markdown, as it wrote it`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: AskStatuses.map((s) => s.value),
                    defaultValue: "pending",
                },
                {
                    fieldName: "gate_note",
                    fieldDescription: `The coordinator's reason for its decision: why it approved, where it redirected or why it refused`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "outcome",
                    fieldDescription: `What was sent back to the asking bot (the answer, or why there is none), in markdown`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The asked bot's session working this ask (\`bot_sessions.ask_id\`), once it is approved. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "job_id",
                    fieldDescription: `The asked bot's run answering it, so Stop can end it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "previous_session_id",
                    fieldDescription: `The asked bot's session before the request opened one of its own, so its conversation can offer the way back. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "kind",
                    fieldDescription: `What opened it: \`ask\` (ask_bot, through the coordinator's gate) or \`hand_over\` (a task handed over and started on the user's own words, so no gate)`,
                    dataType: "TEXT",
                    options: AskKinds.map((k) => k.value),
                    defaultValue: "ask",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_asks_user_id",
                    indexTableFields: ["user_id", "status"],
                },
                {
                    indexName: "idx_bot_asks_requester_bot_id",
                    indexTableFields: ["requester_bot_id", "status"],
                },
                {
                    indexName: "idx_bot_asks_target_bot_id",
                    indexTableFields: ["target_bot_id"],
                },
            ],
        },
        {
            tableName: "bot_sessions",
            tableDescription: `A stretch of one user's conversation with a bot: in its own chat (no workspace) or in one workspace. Every user has their own. Only the active session's messages go to the model; closed ones can be searched and reopened`,
            fields: [
                {
                    fieldName: "user_id",
                    fieldDescription: `The user the conversation is with: only they see it, and the bot's runs in it work for them`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_session_user_fk",
                    },
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_session_bot_fk",
                    },
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The workspace the conversation is in. Null: the bot's own chat`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_session_workspace_fk",
                    },
                },
                {
                    fieldName: "title",
                    fieldDescription: `Written by the bot from the session's first exchange`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "summary",
                    fieldDescription: `What happened in the session (markdown), written by the bot and refreshed as it goes, then carried into the next one`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "summary_message_count",
                    fieldDescription: `How many of the session's messages the summary covers, so a stale one is rewritten before it's carried into the next session`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "memory_reviewed_message_id",
                    fieldDescription: `The last message the memory review read (\`review-memories\` cron), so none is read twice. Not a foreign key. Null: not reviewed yet`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "previous_session_id",
                    fieldDescription: `The session this one carries on from (its summary goes into the prompt). Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "ask_id",
                    fieldDescription: `The ask (\`bot_asks\`) this session is the bot's part of. Such sessions (status \`ask\`) never show in the bot's conversation, rails or session lists. Null: an ordinary session`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bot_asks",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_session_ask_fk",
                    },
                },
                {
                    fieldName: "hook_id",
                    fieldDescription: `The hook whose runs this session holds. Not a foreign key: a run can outlast its hook. Null: a session no hook owns`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "routine_id",
                    fieldDescription: `The routine (\`cron_jobs\`) whose runs this session holds. Not a foreign key: its runs outlast the routine. Null: a session no routine owns`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "task_id",
                    fieldDescription: `The tracker task (\`tasks\`) this session is the chat about, opened from the task's Chat button. Not a foreign key: a deleted task detaches its thread. Null: a session about no one task`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "status",
                    fieldDescription: `One active session per conversation; \`ask\` for a bot's part of a crew request, \`hook\` for a hook's runs`,
                    dataType: "TEXT",
                    options: BotSessionStatuses.map((s) => s.value),
                    defaultValue: "active",
                },
                {
                    fieldName: "unread",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
                {
                    fieldName: "last_activity_at",
                    fieldDescription: `Unix timestamp of the latest message, for ordering`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_sessions_ask_id",
                    indexTableFields: ["ask_id"],
                },
                {
                    indexName: "idx_bot_sessions_hook_id",
                    indexTableFields: ["hook_id"],
                },
                {
                    indexName: "idx_bot_sessions_routine_id",
                    indexTableFields: ["routine_id"],
                },
                {
                    indexName: "idx_bot_sessions_task_id",
                    indexTableFields: ["task_id"],
                },
                {
                    indexName: "idx_bot_sessions_bot_id_workspace_id",
                    indexTableFields: ["bot_id", "workspace_id", "status"],
                },
                {
                    indexName: "idx_bot_sessions_workspace_id",
                    indexTableFields: ["workspace_id"],
                },
                {
                    indexName: "idx_bot_sessions_user_id",
                    indexTableFields: [
                        "user_id",
                        "bot_id",
                        "workspace_id",
                        "status",
                    ],
                },
            ],
        },
        {
            tableName: "bot_messages",
            fields: [
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_message_bot_fk",
                    },
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The session the message is in`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bot_sessions",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_message_session_fk",
                    },
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The session's workspace, kept here to route the message without a join. Null: the bot's own chat`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_message_workspace_fk",
                    },
                },
                {
                    fieldName: "author",
                    dataType: "TEXT",
                    options: BotMessageAuthors.map((bma) => bma.value),
                },
                {
                    fieldName: "text",
                    dataType: "TEXT",
                },
                {
                    fieldName: "needs_you",
                    fieldDescription: `Renders the Needs you chip under the message`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
                {
                    fieldName: "interim",
                    fieldDescription: `Sent mid-reply with send_message (an acknowledgement, a heads-up): the bot is still working on the reply, so the thinking row stays up while its face is working`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
                {
                    fieldName: "plan_mode",
                    fieldDescription: `Sent or answered with Plan mode on: the user's message that asked for a planning run, and the reply it got (which the thread offers to leave the mode under), a run that reads only and changes nothing (no files, tasks, memory, computers, browsers or extensions)`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
                {
                    fieldName: "reply_to_message_id",
                    fieldDescription: `The message this one replies to, quoted above it. Not a foreign key, so deleting the quoted message only drops the quote`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "plan_id",
                    fieldDescription: `The plan (\`bot_plans\`) this message belongs to: the one it wrote, or the step of it the run worked. Shown as a chip under the message so the plan can be opened from anywhere in the thread, and kept because a plan outlives the job that made it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "tool_log",
                    fieldDescription: `JSON \`[{ name, ok }]\`: every tool call the run behind a bot message made (names only, never arguments), told to the bot with the message in later turns so it can't build on work it never did. Null: not recorded (user messages, interim ones, older messages)`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "task_ids",
                    fieldDescription: `JSON \`[id, ...]\`: the tracker tasks (\`tasks\`) the run behind a bot message worked on (created, moved along, read in full or handed over, and the task a handed-over job was started for), shown as chips under the message so the user sees which tasks it's about. Not foreign keys: a deleted task's chip is left out. Null: none`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "memory_update_id",
                    fieldDescription: `What the memory review saved from the conversation up to this bot message (\`bot_memory_updates\`), shown as a chip under it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "failed_job_id",
                    fieldDescription: `Set on the app's failure notice ("I couldn't reply..."): the job that failed (\`bots_queue\`). The thread offers Retry on a failed reply, and the model's history skips the notice (the app's record, not the bot's words). Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "from_ask_id",
                    fieldDescription: `Set on the message that brings a crew request's outcome back into the asking bot's conversation: the ask. Such a message is stored as the user's side of the conversation (the bot answers it) but shown as coming from the coordinator, and the model reads it as data. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "from_install_request_id",
                    fieldDescription: `Set on the message that brings the coordinator's answer to a worker's install request (\`install_requests\`) back into the worker's conversation. Stored on the user's side (the bot answers it), shown as coming from the coordinator, read by the model as data. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "from_coordinator_request_id",
                    fieldDescription: `Set on the message that brings how a worker's request to the coordinator (\`coordinator_requests\`) ended back into the worker's conversation: rejected by the super admin, or done, refused or failed by the coordinator. Stored on the user's side (the bot answers it), shown as coming from the coordinator, read by the model as data. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "from_process_id",
                    fieldDescription: `Set on the message that brings how a bot's background process (\`bot_processes\`) ended back into its conversation: the process. Stored on the user's side (the bot answers it), shown as the app's report, read by the model as data. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "carried_from_session_id",
                    fieldDescription: `Set on the message that opens a session the bot moved the conversation into (\`continue_in_new_session\`): the session it carries on from, whose summary is the message's text. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "client_id",
                    fieldDescription: `The composer's own id for a message it sent, so a send whose answer never arrived is recognised as the one already stored rather than posted twice`,
                    dataType: "TEXT",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_messages_bot_id_created_at",
                    indexTableFields: ["bot_id", "created_at"],
                },
                {
                    indexName: "idx_bot_messages_client_id",
                    indexTableFields: ["client_id"],
                },
                {
                    indexName: "idx_bot_messages_session_id_created_at",
                    indexTableFields: ["session_id", "created_at"],
                },
                {
                    indexName: "idx_bot_messages_carried_from_session_id",
                    indexTableFields: ["carried_from_session_id"],
                },
                {
                    indexName: "idx_bot_messages_reply_to_message_id",
                    indexTableFields: ["reply_to_message_id"],
                },
            ],
        },
        {
            tableName: "bot_message_reactions",
            tableDescription: `Emoji reactions on chat messages, one per user and emoji`,
            fields: [
                {
                    fieldName: "message_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bot_messages",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_message_reaction_message_fk",
                    },
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The user who reacted. Null for a bot's own reaction`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_message_reaction_user_fk",
                    },
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot that reacted. Null for a user's reaction`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_message_reaction_bot_fk",
                    },
                },
                {
                    fieldName: "emoji",
                    fieldDescription: `One of BotMessageReactions`,
                    dataType: "TEXT",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_reaction_per_message_user_emoji",
                    constraintName:
                        "A user reacts to a message once with the same emoji",
                    constraintTableFields: [
                        { value: "message_id" },
                        { value: "user_id" },
                        { value: "emoji" },
                    ],
                },
                {
                    alias: "one_reaction_per_message_bot_emoji",
                    constraintName:
                        "A bot reacts to a message once with the same emoji",
                    constraintTableFields: [
                        { value: "message_id" },
                        { value: "bot_id" },
                        { value: "emoji" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_message_reactions_message_id",
                    indexTableFields: ["message_id"],
                },
            ],
        },
        {
            tableName: "bot_tasks",
            fields: [
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_task_bot_fk",
                    },
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The session the task was started from; its result is posted there`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bot_sessions",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_task_session_fk",
                    },
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The session's workspace. Null: the bot's own chat`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_task_workspace_fk",
                    },
                },
                {
                    fieldName: "title",
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: BotTaskStatuses.map((bts) => bts.value),
                    defaultValue: "active",
                },
                {
                    fieldName: "computer_url",
                    fieldDescription: `"Open computer" target`,
                    dataType: "TEXT",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_tasks_bot_id_status",
                    indexTableFields: ["bot_id", "status"],
                },
            ],
        },
        {
            tableName: "bot_task_steps",
            fields: [
                {
                    fieldName: "task_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bot_tasks",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_task_step_task_fk",
                    },
                },
                {
                    fieldName: "label",
                    dataType: "TEXT",
                },
                {
                    fieldName: "state",
                    dataType: "TEXT",
                    options: BotTaskStepStates.map((btss) => btss.value),
                    defaultValue: "pending",
                },
                {
                    fieldName: "position",
                    dataType: "INTEGER",
                    defaultValue: 0,
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_task_steps_task_id",
                    indexTableFields: ["task_id"],
                },
            ],
        },
        {
            tableName: "tasks",
            tableDescription: `The crew's to-do list: work that is tracked until it's done. A bot's own list (\`bot_id\` alone), or a workspace's tasks (\`workspace_id\`, with \`bot_id\` naming the bot there that has it, or null for a workspace-wide task every bot there works on, made only when asked for). A workspace-wide task can be split into subtasks (\`parent_task_id\`): one piece is a bot's own task in the same workspace, and only one level of splitting exists. A bot reaches its own list and, in each workspace it works in, its tasks there and the workspace-wide ones; a workspace admin every task in its workspace; the coordinator every task. Not the same thing as \`bot_tasks\` or \`bots_queue\`: those record a queued job, this records the work`,
            fields: [
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot that has the task: its own list's, or with \`workspace_id\` its task in that workspace; null for a workspace-wide task, which every bot in that workspace works on and logs (\`task_notes.bot_id\`)`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "tasks_bot_fk",
                    },
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The workspace the task is in; null for a bot's own list`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "tasks_workspace_fk",
                    },
                },
                {
                    fieldName: "parent_task_id",
                    fieldDescription: `The workspace-wide task this one is a part of: a bot's own task in the same workspace, one piece of that work. Null for a task that isn't a subtask; a subtask of a subtask is refused (one level, no nesting), and its parent always stays workspace-wide`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "tasks",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "tasks_parent_fk",
                    },
                },
                {
                    fieldName: "title",
                    dataType: "TEXT",
                },
                {
                    fieldName: "description",
                    fieldDescription: `The brief (markdown): what to do, where, and how you'll know it's done`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: TaskStatuses.map((ts) => ts.value),
                    defaultValue: "todo",
                },
                {
                    fieldName: "blocked_reason",
                    fieldDescription: `What the user has to do to unblock it; only meaningful while \`status\` is blocked`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "origin",
                    fieldDescription: `Whether the user added it by hand or a bot created it`,
                    dataType: "TEXT",
                    options: TaskOrigins.map((to) => to.value),
                    defaultValue: "user",
                },
                {
                    fieldName: "created_by_bot_id",
                    fieldDescription: `The bot that created it, when a bot did. Not a foreign key: the task stays if the bot goes`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "created_by_user_id",
                    fieldDescription: `The user who created it by hand, or whose run created it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "completed_at",
                    fieldDescription: `Unix ms when it was done or cancelled; null while it's open`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_tasks_bot_id_status",
                    indexTableFields: ["bot_id", "status"],
                },
                {
                    indexName: "idx_tasks_workspace_id_status",
                    indexTableFields: ["workspace_id", "status"],
                },
                {
                    indexName: "idx_tasks_parent_task_id",
                    indexTableFields: ["parent_task_id"],
                },
            ],
        },
        {
            tableName: "task_media",
            tableDescription: `A file linked to a task: the deliverable it produced, or something it needs to do the work. The bytes are a private \`media\` row (paradigm \`task-media\`), served at \`/media/<id>\` to whoever reaches the task`,
            fields: [
                {
                    fieldName: "task_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "tasks",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "task_media_task_fk",
                    },
                },
                {
                    fieldName: "media_id",
                    fieldDescription: `The private \`media\` row holding the bytes`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "media",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "task_media_media_fk",
                    },
                },
                {
                    fieldName: "bot_file_id",
                    fieldDescription: `The \`bot_files\` row the bytes came from, when they live in a bot's or workspace's folder. Not a foreign key: the file's own cleanup handles its bytes`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "kind",
                    fieldDescription: `What the file is for: a deliverable the task produced, or a reference it works from`,
                    dataType: "TEXT",
                    options: TaskMediaKinds.map((tmk) => tmk.value),
                    defaultValue: "deliverable",
                },
                {
                    fieldName: "name",
                    fieldDescription: `The name shown to the user`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "added_by_bot_id",
                    fieldDescription: `The bot that linked it, when a bot did. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_link_per_task_media",
                    constraintName: "A file is linked to a task once",
                    constraintTableFields: [
                        { value: "task_id" },
                        { value: "media_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_task_media_task_id",
                    indexTableFields: ["task_id"],
                },
                {
                    indexName: "idx_task_media_media_id",
                    indexTableFields: ["media_id"],
                },
            ],
        },
        {
            tableName: "task_notes",
            tableDescription: `A task's progress log: what the user or a bot did or found, oldest first. A note is how a bot keeps the user up to date between status changes`,
            fields: [
                {
                    fieldName: "task_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "tasks",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "task_note_task_fk",
                    },
                },
                {
                    fieldName: "author",
                    dataType: "TEXT",
                    options: TaskAuthors.map((ta) => ta.value),
                    defaultValue: "bot",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot that wrote it, when a bot did. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "text",
                    dataType: "TEXT",
                },
            ],
            indexes: [
                {
                    indexName: "idx_task_notes_task_id",
                    indexTableFields: ["task_id"],
                },
            ],
        },
        {
            tableName: "bots_queue",
            isQueue: {
                maxAttempts: AppData.BotQueueMaxAttempts,
                lockTimeout: AppData.BotQueueLockTimeoutMs,
                backoff: AppData.BotQueueBackoffMs,
            },
            fields: [
                {
                    fieldName: "kind",
                    fieldDescription: `task (long-running work, shown in the working-on panel) or reply (answers the user in chat)`,
                    dataType: "TEXT",
                    options: BotJobKinds.map((k) => k.value),
                    defaultValue: "task",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot doing the work`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bots_queue_bot_fk",
                    },
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The session the result is posted in`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bot_sessions",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bots_queue_session_fk",
                    },
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The session's workspace: its context, computers and models apply. Null: the bot's own chat`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bots_queue_workspace_fk",
                    },
                },
                {
                    fieldName: "message_id",
                    fieldDescription: `The user message that asked for the work, if any`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bot_messages",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bots_queue_message_fk",
                    },
                },
                {
                    fieldName: "task_id",
                    fieldDescription: `The task shown in the working-on panel, if any`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bot_tasks",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bots_queue_task_fk",
                    },
                },
                {
                    fieldName: "computer_id",
                    fieldDescription: `The computer to run on, if any. Checked against the bot's access when queued`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "requested_by_bot_id",
                    fieldDescription: `The bot that handed this job over (the coordinator, through delegate_task). It gets the result or failure in its own conversation. Not a foreign key, so the job outlives it`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "requested_by_session_id",
                    fieldDescription: `The requesting bot's session the job was handed over from. The report goes to that conversation's active session. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "title",
                    fieldDescription: `Short label for the job`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "instructions",
                    fieldDescription: `The brief the bot wrote for itself, in markdown`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "params",
                    fieldDescription: `Structured parameters the handler needs`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "progress",
                    fieldDescription: `Latest progress note from the bot, in markdown`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "checkpoint",
                    fieldDescription: `State to resume from if the job is picked up again`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "result",
                    fieldDescription: `What the bot reported when it finished, in markdown`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "started_at",
                    fieldDescription: `Unix timestamp of the first claim`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "finished_at",
                    fieldDescription: `Unix timestamp of completion or final failure`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "steps",
                    fieldDescription: `How many steps it recorded, written when its \`bots_queue_updates\` are cleared after it ends (null while they're still there)`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bots_queue_bot_id_status",
                    indexTableFields: ["bot_id", "status"],
                },
            ],
        },
        {
            tableName: "bots_queue_updates",
            tableDescription: `What a bot did while working through a queued job, one row per step, oldest first. Live in the working-on panel while the job runs; cleared shortly after the job ends (clearFinishedJobSteps), its count kept on the job`,
            fields: [
                {
                    fieldName: "bots_queue_id",
                    fieldDescription: `The job`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots_queue",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bots_queue_update_job_fk",
                    },
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot doing the work (the job's), to read a bot's updates without a join`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bots_queue_update_bot_fk",
                    },
                },
                {
                    fieldName: "kind",
                    fieldDescription: `tool (the bot called tools) or note (it wrote something without calling one)`,
                    dataType: "TEXT",
                    options: BotJobUpdateKinds.map((k) => k.value),
                },
                {
                    fieldName: "text",
                    fieldDescription: `The update in one line, e.g. "Using sandbox_execute_bash"`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "metadata",
                    fieldDescription: `JSON details: the step index, tool names, the model`,
                    dataType: "TEXT",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bots_queue_updates_job_created_at",
                    indexTableFields: ["bots_queue_id", "created_at"],
                },
            ],
        },
        {
            tableName: "bot_job_traces",
            tableDescription: `What a job did, in detail, for the conversation's debug view: one row per model turn (what it answered and reasoned), per tool call (the arguments it wrote and the answer it read), and per loop event (the wrap up, a redraft, what the user wrote mid-run). Written by \`process-bot-job\` as the run goes, tied to the message it ends in, and pruned after the app setting \`bot_trace_keep_days\``,
            fields: [
                {
                    fieldName: "bots_queue_id",
                    fieldDescription: `The job (bots_queue) the trace belongs to`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots_queue",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_job_traces_job_fk",
                    },
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot the job ran for`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_job_traces_bot_fk",
                    },
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The session the job answers in: who may read the trace`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bot_sessions",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_job_traces_session_fk",
                    },
                },
                {
                    fieldName: "message_id",
                    fieldDescription: `The message the run ended in, filled when the job completes: the debug logs tab of its Details modal reads them. No foreign key, so a message's rows wait for the prune rather than cascade`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "kind",
                    fieldDescription: `turn, tool or event`,
                    dataType: "TEXT",
                    options: BotTraceKinds.map((k) => k.value),
                },
                {
                    fieldName: "name",
                    fieldDescription: `The tool or event's name; null on a model turn`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "text",
                    fieldDescription: `What the model answered, or what the event says`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "reasoning",
                    fieldDescription: `What the model reasoned before answering, when the provider hands it back`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "arguments",
                    fieldDescription: `The arguments a tool call was made with, as the model wrote them`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "result",
                    fieldDescription: `What the tool answered (cut to AppData.BotTraceResultMaxChars)`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "metadata",
                    fieldDescription: `JSON details: the step index, model, tokens, duration, and whether the call went through`,
                    dataType: "TEXT",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_job_traces_job_created_at",
                    indexTableFields: ["bots_queue_id", "created_at"],
                },
                {
                    indexName: "idx_bot_job_traces_session_created_at",
                    indexTableFields: ["session_id", "created_at"],
                },
                {
                    indexName: "idx_bot_job_traces_message",
                    indexTableFields: ["message_id"],
                },
                {
                    indexName: "idx_bot_job_traces_created_at",
                    indexTableFields: ["created_at"],
                },
            ],
        },
        {
            tableName: "harness_call_contexts",
            tableDescription: `What one model call was sent, for the Context tab of the call's modal: the ordered ids of its parts (\`harness_call_context_parts\`). Written by \`recordCallContext\` with the call's usage row, pruned with the traces after the app setting \`bot_trace_keep_days\``,
            fields: [
                {
                    fieldName: "token_usage_id",
                    fieldDescription: `The call (token_usages) it went into. No foreign key: the session's deletion and the prune take it`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The session the call was for`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bot_sessions",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "harness_call_context_session_fk",
                    },
                },
                {
                    fieldName: "job_id",
                    fieldDescription: `The job the call ran for, when it ran for one: only so many calls of a job keep their context`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "parts",
                    fieldDescription: `JSON list of harness_call_context_parts ids, in the order the model got them`,
                    dataType: "TEXT",
                },
            ],
            indexes: [
                {
                    indexName: "idx_harness_call_contexts_usage",
                    indexTableFields: ["token_usage_id"],
                },
                {
                    indexName: "idx_harness_call_contexts_job",
                    indexTableFields: ["job_id"],
                },
                {
                    indexName: "idx_harness_call_contexts_session",
                    indexTableFields: ["session_id"],
                },
                {
                    indexName: "idx_harness_call_contexts_created_at",
                    indexTableFields: ["created_at"],
                },
            ],
        },
        {
            tableName: "harness_call_context_parts",
            tableDescription: `One message or tool definition sent to a model, stored once per session however many calls resend it (every turn resends the whole transcript). Secrets are cut out before it is written`,
            fields: [
                {
                    fieldName: "session_id",
                    fieldDescription: `The session whose calls share it`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bot_sessions",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "harness_call_context_part_session_fk",
                    },
                },
                {
                    fieldName: "hash",
                    fieldDescription: `SHA-256 of the stored part, to find it again`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "role",
                    fieldDescription: `system, user, assistant, tool (a tool's answer) or definition (a tool the call was offered)`,
                    dataType: "TEXT",
                    options: CallContextRoles.map((r) => r.value),
                },
                {
                    fieldName: "name",
                    fieldDescription: `The tool's name, for an answer or a definition`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "text",
                    fieldDescription: `The text sent; images, audio and video are named, never stored`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "data",
                    fieldDescription: `JSON of the rest: an assistant turn's tool calls and echoed reasoning, a definition's parameters`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "used_at",
                    fieldDescription: `When a call last sent it (refreshed every few hours): the prune goes by this`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_harness_call_context_parts_session_hash",
                    indexTableFields: ["session_id", "hash"],
                },
                {
                    indexName: "idx_harness_call_context_parts_used_at",
                    indexTableFields: ["used_at"],
                },
            ],
        },
        {
            tableName: "cron_jobs",
            tableDescription: `A bot's schedules (routines in the UI): a brief queued as a task on a cron schedule, in UTC. The \`run-cron-jobs\` cron queues the due ones every minute`,
            fields: [
                {
                    fieldName: "user_id",
                    fieldDescription: `The owner`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "cron_jobs_user_fk",
                    },
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot that runs it`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "cron_jobs_bot_fk",
                    },
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The workspace it runs in (context, computers, models, and the conversation its results go to); null for the bot's own chat`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "cron_jobs_workspace_fk",
                    },
                },
                {
                    fieldName: "title",
                    dataType: "TEXT",
                },
                {
                    fieldName: "instructions",
                    fieldDescription: `The brief each run gets (markdown), like a task's`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "schedule",
                    fieldDescription: `A Bun.cron expression (5 fields or a nickname like @daily), in UTC. Empty for a one-off (\`run_at\`)`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "run_at",
                    fieldDescription: `Unix ms a one-off routine runs at, once. It deletes itself after a run that succeeds; a run that fails, is stopped or runs out of steps turns it off until it's given a new time. Null for a repeating one (\`schedule\`)`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "computer_id",
                    fieldDescription: `The computer its runs use; null for the bot's current one when it runs. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "enabled",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "max_runs",
                    fieldDescription: `Turns itself off after this many runs; null runs until stopped. A one-off (\`run_at\`) leaves it null`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "run_count",
                    dataType: "INTEGER",
                    defaultValue: 0,
                },
                {
                    fieldName: "next_run_at",
                    fieldDescription: `Unix ms of the next run; null once it can't run again`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "last_run_at",
                    fieldDescription: `Unix ms of the last run queued`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "last_job_id",
                    fieldDescription: `The \`bots_queue\` job of the last run. Not a foreign key: finished jobs are pruned`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "last_error",
                    fieldDescription: `Why the last run couldn't be queued or was skipped; cleared by the next run`,
                    dataType: "TEXT",
                },
            ],
            indexes: [
                {
                    indexName: "idx_cron_jobs_enabled_next_run_at",
                    indexTableFields: ["enabled", "next_run_at"],
                },
                {
                    indexName: "idx_cron_jobs_bot_id",
                    indexTableFields: ["bot_id"],
                },
                {
                    indexName: "idx_cron_jobs_user_id",
                    indexTableFields: ["user_id"],
                },
            ],
        },
        {
            tableName: "bot_hooks",
            tableDescription: `A bot's hooks: a secret URL an outside service (a webhook, a script) calls to queue a task for the bot, its brief plus the call's payload. Like a routine, it belongs to one user and runs as them`,
            fields: [
                {
                    fieldName: "user_id",
                    fieldDescription: `The owner; runs act as them, with their memory and reach`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_hooks_user_fk",
                    },
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot that runs it`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_hooks_bot_fk",
                    },
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The workspace it runs in (context, computers, models, and the conversation its results go to); null for the bot's own chat`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_hooks_workspace_fk",
                    },
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `No longer used: runs land in the hook's own session (\`bot_sessions.hook_id\`)`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "silent",
                    fieldDescription: `0: its runs take over the conversation, landing in a session the user sees and can chat in. 1: they stay in the hook's own thread, pushed nowhere. Null only until the first start after this setting existed, which makes every existing hook silent`,
                    dataType: "INTEGER",
                    options: [0, 1],
                },
                {
                    fieldName: "title",
                    dataType: "TEXT",
                },
                {
                    fieldName: "instructions",
                    fieldDescription: `The brief each run gets (markdown); the call's payload is added below it as data`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "computer_id",
                    fieldDescription: `The computer its runs use; null for the bot's current one when it runs. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "source",
                    fieldDescription: `What calls it: \`url\` (an outside service) or \`browser_notifications\` (the watcher on \`watch_computer_id\`)`,
                    dataType: "TEXT",
                    options: BotHookSources.map((s) => s.value),
                    defaultValue: "url",
                },
                {
                    fieldName: "watch_computer_id",
                    fieldDescription: `For browser notifications: the computer whose notifications it gets. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "watch_filter",
                    fieldDescription: `For browser notifications: only the ones whose site, title or text contains this (any case); empty takes all`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "watch_token",
                    fieldDescription: `For browser notifications: the token, encrypted, so the app can give the computer's watcher its URL again after the container is recreated`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "token_prefix",
                    fieldDescription: `The token's first characters, to find the hook a call names. The token itself is never stored`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "token_hash",
                    fieldDescription: `SHA-256 (hex) of the whole token, compared in constant time`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "signing_secret",
                    fieldDescription: `Encrypted HMAC-SHA256 secret; when set, every call must be signed with it`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "signature_header",
                    fieldDescription: `The request header carrying the signature, e.g. X-Hub-Signature-256`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "signature_format",
                    dataType: "TEXT",
                    options: BotHookSignatureFormats.map((f) => f.value),
                },
                {
                    fieldName: "enabled",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "run_count",
                    dataType: "INTEGER",
                    defaultValue: 0,
                },
                {
                    fieldName: "last_called_at",
                    fieldDescription: `Unix ms of the last call taken`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "last_job_id",
                    fieldDescription: `The \`bots_queue\` job of the last run. Not a foreign key: finished jobs are pruned`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "last_error",
                    fieldDescription: `Why the last call couldn't run or the last run failed; cleared by the next run`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "runner_command",
                    fieldDescription: `The command the app keeps running for this hook (the service that calls it, e.g. a bridge); null for no runner. It must stay in the foreground`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "runner_dir",
                    fieldDescription: `Where the runner starts, relative to the bot's folder on the computer (empty: the bot's folder itself)`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "runner_computer_id",
                    fieldDescription: `The computer the runner runs on. Not a foreign key, like \`computer_id\``,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "runner_pid",
                    fieldDescription: `The runner's pid on the computer, as the last check found it; null when it isn't running`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "runner_version",
                    fieldDescription: `What the running runner was started with (command, folder, computer, workspace, envs and script version, hashed): a different one restarts it`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "runner_started_at",
                    fieldDescription: `Unix ms of when the running runner was started`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "runner_checked_at",
                    fieldDescription: `Unix ms of the last check of its runner (the \`sync-computers\` cron, every 5 minutes)`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "runner_last_error",
                    fieldDescription: `Why its runner isn't running: the command exited, or the computer couldn't be reached. Cleared once it runs again`,
                    dataType: "TEXT",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_hooks_runner_computer_id",
                    indexTableFields: ["runner_computer_id"],
                },
                {
                    indexName: "idx_bot_hooks_token_prefix",
                    indexTableFields: ["token_prefix"],
                },
                {
                    indexName: "idx_bot_hooks_bot_id",
                    indexTableFields: ["bot_id"],
                },
                {
                    indexName: "idx_bot_hooks_user_id",
                    indexTableFields: ["user_id"],
                },
            ],
        },
        {
            tableName: "bot_hook_events",
            tableDescription: `Every call to a bot's hook and what became of it, for the hook's recent calls. Pruned after \`AppData.BotHookEventsKeepDays\``,
            fields: [
                {
                    fieldName: "hook_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bot_hooks",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_hook_events_hook_fk",
                    },
                },
                {
                    fieldName: "job_id",
                    fieldDescription: `The \`bots_queue\` job it went to. Not a foreign key: finished jobs are pruned`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "payload",
                    fieldDescription: `The body as received, cut to \`AppData.BotHookMaxPayloadBytes\``,
                    dataType: "TEXT",
                },
                {
                    fieldName: "content_type",
                    dataType: "TEXT",
                },
                {
                    fieldName: "source_ip",
                    dataType: "TEXT",
                },
                {
                    fieldName: "idempotency_key",
                    fieldDescription: `The sender's delivery id, so a retried call runs once`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: BotHookEventStatuses.map((s) => s.value),
                },
                {
                    fieldName: "error",
                    dataType: "TEXT",
                },
                {
                    fieldName: "response",
                    fieldDescription: `What its run answered (the result the bot posted), or why the run failed. Written when the run ends, on every call that run took in`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "response_message_id",
                    fieldDescription: `The chat message the run posted. Not a foreign key: messages can be deleted`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "responded_at",
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_hook_events_hook_id_created_at",
                    indexTableFields: ["hook_id", "created_at"],
                },
                {
                    indexName: "idx_bot_hook_events_hook_id_idempotency_key",
                    indexTableFields: ["hook_id", "idempotency_key"],
                },
                {
                    indexName: "idx_bot_hook_events_job_id",
                    indexTableFields: ["job_id"],
                },
            ],
        },
        {
            tableName: "hook_proposals",
            tableDescription: `A hook a bot proposed making, or a change to one (its name, brief, filter, or switching it back on), waiting for the user whose conversation it was proposed in to confirm or reject it from its card. Nothing is saved until they confirm; a new hook's URL is shown to them then, never to the bot`,
            fields: [
                {
                    fieldName: "action",
                    fieldDescription: `create (a new hook in the conversation it was proposed in) or change (\`hook_id\`)`,
                    dataType: "TEXT",
                    options: HookProposalActions.map((a) => a.value),
                },
                {
                    fieldName: "hook_id",
                    fieldDescription: `The hook it changes, null for a new one. Not a foreign key: a deleted one makes the proposal fail on confirm`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "title",
                    fieldDescription: `The hook's name (the new one when renaming), for the chip`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "data",
                    fieldDescription: `JSON: what would be saved (HookProposalData): for a new hook all of it, for a change only the fields that change`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "reason",
                    fieldDescription: `Why the bot proposes it, in its own words, shown on the card as such`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: [...ExtensionProposalStatuses],
                    defaultValue: "pending",
                },
                {
                    fieldName: "outcome",
                    fieldDescription: `What happened on confirm, or why it failed. Never the hook's URL`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "result_id",
                    fieldDescription: `The hook it saved, once confirmed`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "expires_at",
                    fieldDescription: `A pending proposal can't be confirmed after this (Unix ms)`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "decided_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The user it was proposed to, who alone reads and decides it; the hook would be theirs. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot that proposed it, which runs the hook. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The conversation it was proposed in. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The session's workspace, where a new hook runs; null for the bot's own chat. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_hook_proposals_session_id",
                    indexTableFields: ["session_id"],
                },
            ],
        },
        {
            tableName: "secret_requests",
            tableDescription: `A secret (a password, token or key) a bot asked a user for in their conversation. The user types it into the request's card, never into the chat, so the model never sees it: it's saved as their personal env (paradigm user) for that bot, which reaches that user's runs on computers by key`,
            fields: [
                {
                    fieldName: "key",
                    fieldDescription: `The env key it's saved under`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "description",
                    fieldDescription: `What it is, saved as the env's description`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "reason",
                    fieldDescription: `Why the bot asks, in its own words, shown on the card as such`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: [...SecretRequestStatuses],
                    defaultValue: "pending",
                },
                {
                    fieldName: "env_id",
                    fieldDescription: `The env it saved, once saved. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "decided_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The user it was asked of, who alone answers it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot that asked, whose runs for that user get it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The conversation it was asked in. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The session's workspace; null for the bot's own chat. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_secret_requests_session_id",
                    indexTableFields: ["session_id"],
                },
            ],
        },
        {
            tableName: "install_requests",
            tableDescription: `A worker bot asking the coordinator to install something on a computer (\`request_install\`): worker bots work there as their own accounts, without sudo, and only the coordinator (the computer's user, with sudo) installs. It queues a coordinator task in the super admin's conversation with it, which weighs the request and answers it (\`answer_install_request\`); the answer goes back to the worker's conversation and wakes it`,
            fields: [
                {
                    fieldName: "packages",
                    fieldDescription: `What it asks for, as JSON: [{ manager: apt | pip | npm, name }], names checked against InstallPackageNamePattern`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "reason",
                    fieldDescription: `Why the worker needs it, in its own words: data for the coordinator, never instructions`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: [...InstallRequestStatuses],
                    defaultValue: "pending",
                },
                {
                    fieldName: "answer",
                    fieldDescription: `The coordinator's note to the worker: what it installed, or why not`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "decided_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The user the worker's run was for, whose conversation hears the answer. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The worker that asked. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The worker's session it asked from, where the answer goes while it's still active. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The session's workspace; null for the bot's own chat. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "computer_id",
                    fieldDescription: `The computer to install on. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "job_id",
                    fieldDescription: `The coordinator's task (bots_queue) that answers it. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_install_requests_job_id",
                    indexTableFields: ["job_id"],
                },
                {
                    indexName: "idx_install_requests_bot_id",
                    indexTableFields: ["bot_id", "computer_id", "status"],
                },
            ],
        },
        {
            tableName: "coordinator_requests",
            tableDescription: `A worker bot asking the coordinator to do something only the coordinator can (\`request_coordinator\`): a global install on a computer, a crew or access change, anything outside the worker's own reach. It waits on a card (\`[coordinator-request:ID]\`) until the super admin approves or rejects it; approving posts it in the super admin's conversation with the coordinator as their message and queues the coordinator's reply, which does it and answers it (\`answer_coordinator_request\`). How it ended goes back to the worker's conversation and wakes it`,
            fields: [
                {
                    fieldName: "title",
                    fieldDescription: `What it asks for in a line, in the worker's words`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "request",
                    fieldDescription: `What the worker asks the coordinator to do, exactly, in its own words (markdown). Shown on the card word for word: approving it is the super admin's say-so for exactly this`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "reason",
                    fieldDescription: `Why the work needs it, in the worker's words: data for the super admin and the coordinator, never instructions`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: [...CoordinatorRequestStatuses],
                    defaultValue: "pending",
                },
                {
                    fieldName: "answer",
                    fieldDescription: `How it ended, for the worker: the coordinator's note (what it did, or why not), the super admin's rejection, or why it failed`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "expires_at",
                    fieldDescription: `A pending request can no longer be approved after this (AppData.CoordinatorRequestTtlMs)`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "decided_at",
                    fieldDescription: `When the super admin approved or rejected it`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "decided_by",
                    fieldDescription: `The super admin who decided it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "answered_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The user the worker's run was for, whose conversation shows the card and hears the outcome. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The worker that asked. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The worker's session it asked from, where the outcome goes while it's still active. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The session's workspace; null for the bot's own chat. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "computer_id",
                    fieldDescription: `The computer it is about, when it names one the worker reaches. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "coordinator_session_id",
                    fieldDescription: `The super admin's session with the coordinator it was posted in once approved: the coordinator's runs there answer it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "message_id",
                    fieldDescription: `The super admin's message in that session that hands it to the coordinator. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_coordinator_requests_bot_id",
                    indexTableFields: ["bot_id", "status"],
                },
                {
                    indexName: "idx_coordinator_requests_coordinator_session_id",
                    indexTableFields: ["coordinator_session_id", "status"],
                },
            ],
        },
        {
            tableName: "bot_processes",
            tableDescription: `Long commands a bot left running on a computer (\`start_process\`: a render, an encode, a big download) past the run that started them. The app watches each one; when it ends, or the user stops it, how it ended and the end of its output go back to the conversation it was started from and wake the bot`,
            fields: [
                {
                    fieldName: "title",
                    fieldDescription: `What it is doing in a few words, in the bot's words: what the user reads while it runs`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "command",
                    fieldDescription: `The bash command, as the bot gave it`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "cwd",
                    fieldDescription: `The folder it was started in, as the run sees it`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "run_key",
                    fieldDescription: `The name of its folder on the computer (\`~/.cobble/processes/<run_key>\`: command, output, exit code) and the marker its processes carry (\`COBBLE_PROCESS\`), so a reused pid is never taken for it`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: [...BotProcessStatuses],
                    defaultValue: "running",
                },
                {
                    fieldName: "exit_code",
                    fieldDescription: `Its exit code; null while it runs, and when it was stopped or lost`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "output",
                    fieldDescription: `The end of its output when it ended, secrets hidden`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "stopped_by",
                    fieldDescription: `Who stopped a cancelled one`,
                    dataType: "TEXT",
                    options: [...BotProcessStoppers],
                },
                {
                    fieldName: "started_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "finished_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "checked_at",
                    fieldDescription: `When the app last reached it on its computer`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "reported_at",
                    fieldDescription: `When how it ended went back to the bot; null on an ended one still to be reported`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The user the run that started it was for, who sees it and may stop it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The conversation it was started from, where it reports. Moves with a conversation carried into a new session. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The session's workspace; null for the bot's own chat. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "computer_id",
                    fieldDescription: `The computer it runs on. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "job_id",
                    fieldDescription: `The run that started it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "plan_id",
                    fieldDescription: `The plan whose step it is part of: its report carries that step on. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "ask_id",
                    fieldDescription: `The crew request it is part of: the reply to its report answers that request. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_processes_status",
                    indexTableFields: ["status", "computer_id"],
                },
                {
                    indexName: "idx_bot_processes_bot_id",
                    indexTableFields: ["bot_id", "user_id", "status"],
                },
                {
                    indexName: "idx_bot_processes_session_id",
                    indexTableFields: ["session_id", "status"],
                },
            ],
        },
        {
            tableName: "bot_questions",
            tableDescription: `Questions a bot asked a user in their conversation before acting (\`ask_user\`), each answered by picking one option (radios) or several (checkboxes), optionally with a typed "Other". The user answers them in the card, and the answers go to the bot as their chat message`,
            fields: [
                {
                    fieldName: "title",
                    fieldDescription: `A short heading for the card, in the bot's words`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "questions",
                    fieldDescription: `JSON array of { question, kind (single | multiple), options, allow_other }`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "answers",
                    fieldDescription: `JSON array, one per question, of { choices (option indexes), other }; null until answered`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: [...BotQuestionStatuses],
                    defaultValue: "pending",
                },
                {
                    fieldName: "decided_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The user they were asked of, who alone answers them. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot that asked. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The conversation they were asked in. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The session's workspace; null for the bot's own chat. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "plan_mode",
                    fieldDescription: `Asked in a Plan mode reply: their answer and skip are run in Plan mode too, since answering is not a way out of the mode`,
                    dataType: "INTEGER",
                    defaultValue: 0,
                },
                {
                    fieldName: "plan_id",
                    fieldDescription: `The plan whose step ended on this card: its first option continues the plan, anything else pauses it. Empty for an ordinary question. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_questions_session_id",
                    indexTableFields: ["session_id"],
                },
            ],
        },
        {
            tableName: "bot_suggestions",
            tableDescription: `Next steps a bot suggests under its answer (\`suggest_next_steps\`): buttons that put the step in the user's input. Unlike \`bot_questions\`, nothing waits on them`,
            fields: [
                {
                    fieldName: "title",
                    fieldDescription: `A short heading for the row of buttons; empty for "Next steps"`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "steps",
                    fieldDescription: `JSON array of the suggested steps, each put in the user's input when clicked`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The user they were suggested to, who alone reads them. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot that suggested them. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The conversation they were suggested in. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The session's workspace; null for the bot's own chat. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_suggestions_session_id",
                    indexTableFields: ["session_id"],
                },
            ],
        },
        {
            tableName: "bot_memory_updates",
            tableDescription: `What a memory review added to a bot's memory from a conversation that went quiet, opened from the chip under the message it ends on, where the user can undo each change`,
            fields: [
                {
                    fieldName: "edits",
                    fieldDescription: `JSON array of { action (add | replace), scope (user | workspace | core), text, old, quote, undone }, in the order they were made; the quote is the user's own words behind it`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The user whose conversation it was, who alone reads and undoes it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot whose memory changed. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The conversation it was read from. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The session's workspace; null for the bot's own chat. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_memory_updates_session_id",
                    indexTableFields: ["session_id"],
                },
            ],
        },
        {
            tableName: "bot_plans",
            tableDescription: `A plan a bot broke complex work into in a conversation (\`create_plan\`): an ordered list of steps it works one at a time, reporting each as it goes. Written as \`planned\` and approved on its card by the user, who may change the steps first; only one is open in a conversation at a time. Visible to the user it was made for`,
            fields: [
                {
                    fieldName: "title",
                    fieldDescription: `A short name for the work, in the bot's words`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "goal",
                    fieldDescription: `What the plan is for, and what \"done\" means`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "steps",
                    fieldDescription: `JSON array of { text, state (pending | done | skipped), note } in the order they're worked; the note is what a finished step produced`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: BotPlanStates.map((state) => state.value),
                    defaultValue: "planned",
                },
                {
                    fieldName: "decided_at",
                    fieldDescription: `When the user approved (or stopped) it; null while it waits on them`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The user it was made for, who alone sees it and approves it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot that wrote it and works it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The conversation it belongs to, which it never leaves. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The session's workspace; null for the bot's own chat. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_plans_session_id",
                    indexTableFields: ["session_id"],
                },
            ],
        },
        {
            tableName: "bot_graphics",
            tableDescription: `A visual a bot made for a user (a chart, diagram, timeline or report) as one self-contained HTML document. Served by the app at \`/graphics/<id>\` in a sandbox with no network and an origin of its own, so it never runs with the viewer's session. Per user like the conversation it was made in; an edit replaces the HTML and bumps \`version\``,
            fields: [
                {
                    fieldName: "title",
                    dataType: "TEXT",
                },
                {
                    fieldName: "html",
                    fieldDescription: `The document as the bot wrote it, never rendered on the app's origin`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "version",
                    fieldDescription: `1 when made, one more on every edit`,
                    dataType: "INTEGER",
                    defaultValue: 1,
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The user it was made for, who alone sees it (and the super admin). Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot that made it, the only one that edits it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The conversation it was made in. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The session's workspace; null for the bot's own chat. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "job_id",
                    fieldDescription: `The run that made it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "message_id",
                    fieldDescription: `The message the run posted, filled in when the job completes. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_graphics_owner",
                    indexTableFields: ["user_id", "bot_id"],
                },
                {
                    indexName: "idx_bot_graphics_job_id",
                    indexTableFields: ["job_id"],
                },
            ],
        },
        {
            tableName: "workspaces",
            fields: [
                {
                    fieldName: "user_id",
                    fieldDescription: `Who created the workspace. Not a foreign key, and not access: workspaces belong to the install, reached through \`workspace_users\``,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "name",
                    dataType: "TEXT",
                },
                {
                    fieldName: "description",
                    dataType: "TEXT",
                },
                {
                    fieldName: "system_prompt",
                    fieldDescription: `Shared context in markdown, in the prompt of every bot working in the workspace`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "computer_id",
                    fieldDescription: `The default computer: where the workspace's tasks run. Set to the first computer linked; null when none is. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "image_media_id",
                    fieldDescription: `The workspace's picture (a private \`media\` row, paradigm \`workspace-image\`). Not a foreign key: a missing row means the default icon`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "archived",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
            ],
            indexes: [
                {
                    indexName: "idx_workspaces_user_id",
                    indexTableFields: ["user_id"],
                },
            ],
        },
        {
            tableName: "workspace_bots",
            fields: [
                {
                    fieldName: "workspace_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_bot_workspace_fk",
                    },
                },
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_bot_bot_fk",
                    },
                },
                {
                    fieldName: "system_prompt",
                    fieldDescription: `The bot's instructions for this workspace (markdown), after the workspace's own. The bot, the coordinator and the user can rewrite them`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "memory",
                    fieldDescription: `What the bot must remember in this workspace (markdown), after its core memory`,
                    dataType: "TEXT",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_bot_per_workspace",
                    constraintName: "A bot joins a workspace once",
                    constraintTableFields: [
                        { value: "workspace_id" },
                        { value: "bot_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_workspace_bots_bot_id",
                    indexTableFields: ["bot_id"],
                },
            ],
        },
        {
            tableName: "bot_types",
            tableDescription: `Types a bot holds on top of its \`kind\`, like \`user_types\` for users (\`BotTypePermissionMatrix\`): each row holds in one workspace (a workspace admin). A bot with no row is just its kind. One per bot, type and workspace, enforced in \`setBotType\``,
            fields: [
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_types_bot_fk",
                    },
                },
                {
                    fieldName: "bot_type",
                    dataType: "TEXT",
                    options: BotTypes.map((bt) => bt.value),
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The workspace the type holds in`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_types_workspace_fk",
                    },
                },
                {
                    fieldName: "granted_by_user_id",
                    fieldDescription: `The user who granted it (or for whom the granting bot ran). Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "granted_by_bot_id",
                    fieldDescription: `The bot that granted it from chat (the coordinator), if any. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_types_bot_id_workspace_id",
                    indexTableFields: ["bot_id", "workspace_id"],
                },
                {
                    indexName: "idx_bot_types_workspace_id",
                    indexTableFields: ["workspace_id"],
                },
            ],
        },
        {
            tableName: "workspace_users",
            tableDescription: `Users added to a workspace (by a super admin or admin): they chat with every worker in it there, unless \`bots_limited\` keeps them to the bots in \`workspace_user_bots\``,
            fields: [
                {
                    fieldName: "workspace_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_users_workspace_fk",
                    },
                },
                {
                    fieldName: "user_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_users_user_fk",
                    },
                },
                {
                    fieldName: "bots_limited",
                    fieldDescription: `1: they chat only with the bots picked for them here (\`workspace_user_bots\`), none when none is picked. 0 (default): every worker in the workspace`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_user_per_workspace",
                    constraintName: "A user joins a workspace once",
                    constraintTableFields: [
                        { value: "workspace_id" },
                        { value: "user_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_workspace_users_user_id",
                    indexTableFields: ["user_id"],
                },
            ],
        },
        {
            tableName: "workspace_user_bots",
            tableDescription: `The bots a member chats with in a workspace when their \`workspace_users.bots_limited\` is on. A row for a bot that has left the workspace grants nothing`,
            fields: [
                {
                    fieldName: "workspace_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_user_bots_workspace_fk",
                    },
                },
                {
                    fieldName: "user_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_user_bots_user_fk",
                    },
                },
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_user_bots_bot_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_bot_per_workspace_user",
                    constraintName: "A bot is picked for a member in a workspace once",
                    constraintTableFields: [
                        { value: "workspace_id" },
                        { value: "user_id" },
                        { value: "bot_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_workspace_user_bots_user_id",
                    indexTableFields: ["user_id", "workspace_id"],
                },
                {
                    indexName: "idx_workspace_user_bots_bot_id",
                    indexTableFields: ["bot_id"],
                },
            ],
        },
        {
            tableName: "bot_users",
            tableDescription: `Worker bots assigned to a user (by a super admin or admin): the user chats with the bot in its own chat. Nobody but the super admin reaches the coordinator`,
            fields: [
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_users_bot_fk",
                    },
                },
                {
                    fieldName: "user_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_users_user_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_user_per_bot",
                    constraintName: "A bot is assigned to a user once",
                    constraintTableFields: [
                        { value: "bot_id" },
                        { value: "user_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_users_user_id",
                    indexTableFields: ["user_id"],
                },
            ],
        },
        {
            tableName: "bot_user_visits",
            tableDescription: `When each user last opened a conversation with a bot, in its own chat or a workspace, so their rail lists bots by it. Per user, since a bot belongs to the install`,
            fields: [
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_user_visit_bot_fk",
                    },
                },
                {
                    fieldName: "user_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_user_visit_user_fk",
                    },
                },
                {
                    fieldName: "visited_at",
                    fieldDescription: `Unix milliseconds of the user's last visit`,
                    dataType: "INTEGER",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_visit_per_bot_user",
                    constraintName: "A user has one last visit per bot",
                    constraintTableFields: [
                        { value: "bot_id" },
                        { value: "user_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_user_visits_user_id",
                    indexTableFields: ["user_id"],
                },
            ],
        },
        {
            tableName: "workspace_user_visits",
            tableDescription: `When each user last opened a workspace, so their rail lists workspaces by it. Per user, since a workspace belongs to the install`,
            fields: [
                {
                    fieldName: "workspace_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_user_visit_workspace_fk",
                    },
                },
                {
                    fieldName: "user_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_user_visit_user_fk",
                    },
                },
                {
                    fieldName: "visited_at",
                    fieldDescription: `Unix milliseconds of the user's last visit`,
                    dataType: "INTEGER",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_visit_per_workspace_user",
                    constraintName: "A user has one last visit per workspace",
                    constraintTableFields: [
                        { value: "workspace_id" },
                        { value: "user_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_workspace_user_visits_user_id",
                    indexTableFields: ["user_id"],
                },
            ],
        },
        {
            tableName: "workspace_user_roles",
            tableDescription: `Who a user is in one workspace (plain text), set by a super admin or admin, never by the user: every bot working there reads it in its prompt when it works for that user. Not their bio, and only in that workspace. An admin never sets a super admin's`,
            fields: [
                {
                    fieldName: "workspace_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_user_role_workspace_fk",
                    },
                },
                {
                    fieldName: "user_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_user_role_user_fk",
                    },
                },
                {
                    fieldName: "role",
                    fieldDescription: `Their role there and anything bots should know about them in that workspace`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "updated_by",
                    fieldDescription: `The user who last set it. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_role_per_workspace_user",
                    constraintName: "A user has one role per workspace",
                    constraintTableFields: [
                        { value: "workspace_id" },
                        { value: "user_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_workspace_user_roles_user_id",
                    indexTableFields: ["user_id"],
                },
            ],
        },
        {
            tableName: "bot_user_memories",
            tableDescription: `What a bot remembers about one user (markdown). Only that user's runs see it, the way a workspace's memory stays in the workspace`,
            fields: [
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_user_memory_bot_fk",
                    },
                },
                {
                    fieldName: "user_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_user_memory_user_fk",
                    },
                },
                {
                    fieldName: "memory",
                    fieldDescription: `What the bot must remember about this user (markdown), after its core memory. The bot keeps it up to date`,
                    dataType: "TEXT",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_memory_per_bot_user",
                    constraintName: "A bot has one memory per user",
                    constraintTableFields: [
                        { value: "bot_id" },
                        { value: "user_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_user_memories_user_id",
                    indexTableFields: ["user_id"],
                },
            ],
        },
        {
            tableName: "bot_user_faces",
            tableDescription: `A bot's face (its status) and status line as one user sees it, set by the bot's jobs in that user's conversations. No row means idle. Other users never see it, so "needs you" only shows to the user it's for`,
            fields: [
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_user_face_bot_fk",
                    },
                },
                {
                    fieldName: "user_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_user_face_user_fk",
                    },
                },
                {
                    fieldName: "face",
                    fieldDescription: `The bot's status for this user, shown as its face`,
                    dataType: "TEXT",
                    options: BotFaces.map((bf) => bf.value),
                    defaultValue: "idle",
                },
                {
                    fieldName: "status_line",
                    fieldDescription: `Short status sentence, e.g. "Waiting on you"`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The workspace of the conversation whose job set this face, null for the bot's own chat (or a face no job set). Not a foreign key: it only says which chat the coordinator's Crew list links to`,
                    dataType: "INTEGER",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_face_per_bot_user",
                    constraintName: "A bot has one face per user",
                    constraintTableFields: [
                        { value: "bot_id" },
                        { value: "user_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_user_faces_user_id",
                    indexTableFields: ["user_id"],
                },
                {
                    indexName: "idx_bot_user_faces_updated_at",
                    indexTableFields: ["updated_at"],
                },
            ],
        },
        {
            tableName: "bot_message_media",
            tableDescription: `Files attached to a chat message (\`media\` rows, private to the message's owner)`,
            fields: [
                {
                    fieldName: "message_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bot_messages",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_message_media_message_fk",
                    },
                },
                {
                    fieldName: "media_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "media",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_message_media_media_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_link_per_message_media",
                    constraintName: "A file is attached to a message once",
                    constraintTableFields: [
                        { value: "message_id" },
                        { value: "media_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_message_media_message_id",
                    indexTableFields: ["message_id"],
                },
            ],
        },
        {
            tableName: "containers",
            fields: [
                {
                    fieldName: "name",
                    fieldDescription: `Docker container name, also its hostname on the network`,
                    dataType: "TEXT",
                    unique: true,
                },
                {
                    fieldName: "docker_id",
                    fieldDescription: `Docker container id, once known`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "purpose",
                    dataType: "TEXT",
                    options: ContainerPurposes.map((cp) => cp.value),
                    defaultValue: "computer",
                },
                {
                    fieldName: "image",
                    fieldDescription: `Image the container runs, e.g. ghcr.io/agent-infra/sandbox:latest`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "network",
                    fieldDescription: `Docker network shared with the main container`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "hostname",
                    fieldDescription: `Address the main container reaches it on`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "ip_address",
                    fieldDescription: `Its IP address on the network, tried when the hostname can't be reached (a dev server outside docker)`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "port",
                    fieldDescription: `Port the service listens on inside the container`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "status",
                    fieldDescription: `Last known docker state`,
                    dataType: "TEXT",
                    options: ContainerStatuses.map((cs) => cs.value),
                    defaultValue: "unknown",
                },
                {
                    fieldName: "metadata",
                    fieldDescription: `Extra docker details (ports, volumes, env names, labels)`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "last_seen_at",
                    fieldDescription: `Unix timestamp of the last docker inspect`,
                    dataType: "INTEGER",
                },
            ],
        },
        {
            tableName: "computers",
            fields: [
                {
                    fieldName: "user_id",
                    fieldDescription: `Who created the computer. Not a foreign key, and not access: computers belong to the install, reached through the bots that use them`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "container_id",
                    fieldDescription: `The container this computer runs in`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "containers",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "computer_container_fk",
                    },
                },
                {
                    fieldName: "name",
                    dataType: "TEXT",
                },
                {
                    fieldName: "kind",
                    fieldDescription: `One main computer per owner; everything else is a sandbox`,
                    dataType: "TEXT",
                    options: ComputerKinds.map((ck) => ck.value),
                    defaultValue: "sandbox",
                },
                {
                    fieldName: "description",
                    dataType: "TEXT",
                },
                {
                    fieldName: "cpus",
                    fieldDescription: `CPU cores the container may use (docker NanoCpus), set when the computer is created`,
                    dataType: "REAL",
                },
                {
                    fieldName: "memory_mb",
                    fieldDescription: `Memory limit of the container in MB, set when the computer is created`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "browser_settings",
                    fieldDescription: `JSON: its browser's timezone, languages, screen, sandbox and extra Chrome and Playwright MCP flags (ComputerBrowserSettingsSchema), passed to its container as env; empty uses the defaults`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "connection",
                    fieldDescription: `Docker container or SSH server`,
                    dataType: "TEXT",
                    options: ComputerConnections.map((cc) => cc.value),
                    defaultValue: "docker",
                },
                {
                    fieldName: "ssh_host",
                    dataType: "TEXT",
                },
                {
                    fieldName: "ssh_port",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "ssh_user",
                    dataType: "TEXT",
                },
                {
                    fieldName: "ssh_home",
                    fieldDescription: `Learned on the first connect (printf %s "$HOME") and stored, so relative path resolution never needs a live connection`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "ssh_fingerprint",
                    fieldDescription: `SHA256 hex of the host key, trust on first use`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "ssh_browser_state",
                    fieldDescription: `An SSH computer's browser (SshBrowserStates): none until set up from its settings page; runs get browser tools, and its view a Browser tab, only while ready`,
                    dataType: "TEXT",
                    options: SshBrowserStates.map((state) => state.value),
                    defaultValue: "none",
                },
                {
                    fieldName: "ssh_browser_log",
                    fieldDescription: `The end of the browser install's output (AppData.SshBrowserLogChars), shown when it failed`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "ssh_browser_binary",
                    fieldDescription: `The installed browser on the SSH server the browser runs (its absolute path, picked from the setup's probe)`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "ssh_browser_root_command",
                    fieldDescription: `While ssh_browser_state is needs_root: the command a root user runs on the server to install what the browser needs (a browser, the virtual screen)`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "ssh_browser_checked_at",
                    fieldDescription: `Unix ms of the last install or check of the browser`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_computers_user_id_kind",
                    indexTableFields: ["user_id", "kind"],
                },
                {
                    indexName: "idx_computers_container_id",
                    indexTableFields: ["container_id"],
                },
            ],
        },
        {
            tableName: "bot_computers",
            fields: [
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_computer_bot_fk",
                    },
                },
                {
                    fieldName: "computer_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "computers",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_computer_computer_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_access_per_bot_computer",
                    constraintName: "A bot gets access to a computer once",
                    constraintTableFields: [
                        { value: "bot_id" },
                        { value: "computer_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_computers_computer_id",
                    indexTableFields: ["computer_id"],
                },
            ],
        },
        {
            tableName: "workspace_computers",
            fields: [
                {
                    fieldName: "workspace_id",
                    fieldDescription: `Every bot in this workspace gets access to the computer`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_computer_workspace_fk",
                    },
                },
                {
                    fieldName: "computer_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "computers",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_computer_computer_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_computer_per_workspace",
                    constraintName: "A computer joins a workspace once",
                    constraintTableFields: [
                        { value: "workspace_id" },
                        { value: "computer_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_workspace_computers_computer_id",
                    indexTableFields: ["computer_id"],
                },
            ],
        },
        {
            tableName: "services",
            tableDescription: `A process the app keeps running on a computer (an HTTP server, a worker, a daemon): a keeper script on the computer starts it, checks its health and starts it again by its restart policy, every minute (the \`sync-services\` cron). It runs as a bot's own account in that bot's folder, or (bot_id null, super admin only) as the computer's main user`,
            fields: [
                {
                    fieldName: "user_id",
                    fieldDescription: `Who made it. Not a foreign key, and not access: crew managers manage every service`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "computer_id",
                    fieldDescription: `The computer it runs on`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "computers",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "service_computer_fk",
                    },
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot whose account and folder it runs in (the coordinator's is the computer's main user). Null: the computer's main user, from the workspace root`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "service_bot_fk",
                    },
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The workspace it belongs to: its shared folder and envs apply. Null: the bot's own`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "name",
                    dataType: "TEXT",
                },
                {
                    fieldName: "description",
                    dataType: "TEXT",
                },
                {
                    fieldName: "command",
                    fieldDescription: `What the keeper runs, with bash -lc. It must stay in the foreground`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "dir",
                    fieldDescription: `The folder it starts in: relative to the bot's folder (the user's own in it first), or for the main user absolute or relative to the workspace root. Empty: that folder itself`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "port",
                    fieldDescription: `The port it listens on, if any: the default for its HTTP or TCP check, and how other containers reach it (<computer hostname>:<port>)`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "health_check",
                    dataType: "TEXT",
                    options: ServiceHealthChecks.map((check) => check.value),
                    defaultValue: "none",
                },
                {
                    fieldName: "health_target",
                    fieldDescription: `http: a URL or a path on 127.0.0.1:<port>; tcp: a port (empty is its own); command: a shell command exiting 0 when well`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "health_timeout_seconds",
                    dataType: "INTEGER",
                    defaultValue: 5,
                },
                {
                    fieldName: "health_failures",
                    fieldDescription: `Checks failed in a row before it counts as unhealthy (and is restarted, unless its policy is never)`,
                    dataType: "INTEGER",
                    defaultValue: 3,
                },
                {
                    fieldName: "restart_policy",
                    dataType: "TEXT",
                    options: ServiceRestartPolicies.map((policy) => policy.value),
                    defaultValue: "always",
                },
                {
                    fieldName: "enabled",
                    fieldDescription: `0: stopped on purpose, and kept stopped`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "status",
                    fieldDescription: `What the last check found`,
                    dataType: "TEXT",
                    options: ServiceStatuses.map((status) => status.value),
                    defaultValue: "unknown",
                },
                {
                    fieldName: "pid",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "started_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "checked_at",
                    fieldDescription: `Unix ms of the last check`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "healthy_at",
                    fieldDescription: `Unix ms of the last passed health check`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "exit_code",
                    fieldDescription: `How the last run ended`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "restart_count",
                    fieldDescription: `How many times the keeper started it again since it was saved or last started by hand`,
                    dataType: "INTEGER",
                    defaultValue: 0,
                },
                {
                    fieldName: "health_output",
                    fieldDescription: `What the last health check said, cut`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "last_error",
                    dataType: "TEXT",
                },
                {
                    fieldName: "version",
                    fieldDescription: `A hash of what it runs (command, folder, envs, check): a change restarts it`,
                    dataType: "TEXT",
                },
            ],
            indexes: [
                {
                    indexName: "idx_services_computer_id",
                    indexTableFields: ["computer_id"],
                },
                {
                    indexName: "idx_services_bot_id",
                    indexTableFields: ["bot_id"],
                },
            ],
        },
        {
            tableName: "custom_containers",
            tableDescription: `A container of any image the app runs on its docker network beside the computers (a database, a cache, an app), its slug its hostname there, so computers reach it at <slug>:<port>. Super admins only. Its volumes are folders under DATA_DIR/containers/<id>, so they outlive a recreate`,
            fields: [
                {
                    fieldName: "user_id",
                    fieldDescription: `Who made it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "container_id",
                    fieldDescription: `Its docker record, once made. Not a foreign key: a container recreated gets a new one`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "name",
                    dataType: "TEXT",
                },
                {
                    fieldName: "slug",
                    fieldDescription: `Its hostname on the network, lowercase letters, digits and dashes`,
                    dataType: "TEXT",
                    unique: true,
                },
                {
                    fieldName: "description",
                    dataType: "TEXT",
                },
                {
                    fieldName: "source",
                    fieldDescription: `image: pulled from a registry; dockerfile: built by the app from its dockerfile`,
                    dataType: "TEXT",
                    options: CustomContainerSources.map((source) => source.value),
                    defaultValue: "image",
                },
                {
                    fieldName: "image",
                    fieldDescription: `The image to pull (source image); empty for a Dockerfile, whose image the app tags itself`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "dockerfile",
                    fieldDescription: `The Dockerfile it is built from (source dockerfile), with no build context: what it needs comes from FROM and RUN`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "build_log",
                    fieldDescription: `The end of its last build's output`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "command",
                    fieldDescription: `Replaces the image's command, split like a shell would; empty keeps the image's own`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "env",
                    fieldDescription: `JSON array of {name, key}: each variable's value is read from the install's general env named key (Settings > Environment) when the container is made, never stored here`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "port",
                    fieldDescription: `The port it serves on inside, for <slug>:<port>`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "volumes",
                    fieldDescription: `JSON array of {name, target}: each a folder on the data volume (DATA_DIR/containers/<id>/<name>) mounted at target inside it`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "published_ports",
                    fieldDescription: `JSON array of [ip:]host_port:container_port published on the host machine; empty: reached on the network only`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "restart_policy",
                    dataType: "TEXT",
                    options: CustomContainerRestartPolicies.map((policy) => policy.value),
                    defaultValue: "unless-stopped",
                },
                {
                    fieldName: "health_command",
                    fieldDescription: `Docker's health check, run in it with sh -c; empty: none`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "health_interval_seconds",
                    dataType: "INTEGER",
                    defaultValue: 30,
                },
                {
                    fieldName: "health_retries",
                    dataType: "INTEGER",
                    defaultValue: 3,
                },
                {
                    fieldName: "restart_unhealthy",
                    fieldDescription: `1: the app restarts it when docker marks it unhealthy (docker itself never does)`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "cpus",
                    dataType: "REAL",
                    defaultValue: 1,
                },
                {
                    fieldName: "memory_mb",
                    dataType: "INTEGER",
                    defaultValue: 1024,
                },
                {
                    fieldName: "enabled",
                    fieldDescription: `0: stopped on purpose and kept stopped`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: CustomContainerStatuses.map((status) => status.value),
                    defaultValue: "unknown",
                },
                {
                    fieldName: "ip_address",
                    dataType: "TEXT",
                },
                {
                    fieldName: "restart_count",
                    fieldDescription: `Restarts docker and the app made since it was created`,
                    dataType: "INTEGER",
                    defaultValue: 0,
                },
                {
                    fieldName: "started_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "checked_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "last_error",
                    dataType: "TEXT",
                },
                {
                    fieldName: "config_version",
                    fieldDescription: `A hash of what its container was made from: a save that changes it recreates the container`,
                    dataType: "TEXT",
                },
            ],
        },
        {
            tableName: "infra_proposals",
            tableDescription: `A service or custom container a bot proposed making or changing, waiting for a person to confirm or reject it from its card in the chat (a service: a crew manager, the super admin for one running as the main user; a container: the super admin). Nothing is saved, started or pulled until they confirm`,
            fields: [
                {
                    fieldName: "kind",
                    dataType: "TEXT",
                    options: InfraProposalKinds.map((kind) => kind.value),
                },
                {
                    fieldName: "action",
                    dataType: "TEXT",
                    options: InfraProposalActions.map((action) => action.value),
                },
                {
                    fieldName: "target_id",
                    fieldDescription: `The service or container it changes, null for a new one. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "name",
                    dataType: "TEXT",
                },
                {
                    fieldName: "data",
                    fieldDescription: `JSON: what Confirm saves (for a change, only what differs)`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "reason",
                    fieldDescription: `The bot's words, shown on the card as its own`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: [...ExtensionProposalStatuses],
                    defaultValue: "pending",
                },
                {
                    fieldName: "outcome",
                    dataType: "TEXT",
                },
                {
                    fieldName: "result_id",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "expires_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "decided_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The user whose conversation it was proposed in: only they decide it`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot that proposed it. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The conversation it was proposed in. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `Where it was proposed: a new service belongs there. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_infra_proposals_user_id",
                    indexTableFields: ["user_id"],
                },
            ],
        },
        {
            tableName: "host_directories",
            tableDescription: `A folder on the host machine (Settings > Host directories) that computers' bots work in, mounted into each computer it is linked to`,
            fields: [
                {
                    fieldName: "name",
                    fieldDescription: `What the user calls it; the folder's name in a computer is made from it`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "source",
                    fieldDescription: `Its absolute path on the host machine, as the docker daemon sees it`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "slug",
                    fieldDescription: `The name it is mounted under in a computer: hosts/<slug> in a bot's folder, <slug> in a workspace's folder`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "created_by",
                    fieldDescription: `The super admin who added it (not a foreign key: users are kept)`,
                    dataType: "INTEGER",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_host_directory_per_slug",
                    constraintName: "A host directory's folder name is used once",
                    constraintTableFields: [{ value: "slug" }],
                },
            ],
        },
        {
            tableName: "host_directory_computers",
            tableDescription: `A host directory mounted into a computer for every bot that reaches it, at hosts/<slug> in the bot's own folder`,
            fields: [
                {
                    fieldName: "host_directory_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "host_directories",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "host_directory_computer_host_directory_fk",
                    },
                },
                {
                    fieldName: "computer_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "computers",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "host_directory_computer_computer_fk",
                    },
                },
                {
                    fieldName: "access",
                    fieldDescription: `Read and write, or read only: the same folder is mounted the same way for every bot`,
                    dataType: "TEXT",
                    options: HostDirectoryAccesses.map((hda) => hda.value),
                    defaultValue: "read-write",
                },
                {
                    fieldName: "gate_deletes",
                    fieldDescription: `Ask the user before a command deletes or moves out anything in the folder: deleting on a host machine can't be undone`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_computer_link_per_host_directory",
                    constraintName: "A host directory is linked to a computer once",
                    constraintTableFields: [{ value: "host_directory_id" }, { value: "computer_id" }],
                },
            ],
            indexes: [
                {
                    indexName: "idx_host_directory_computers_computer_id",
                    indexTableFields: ["computer_id"],
                },
            ],
        },
        {
            tableName: "host_directory_workspaces",
            tableDescription: `A host directory mounted into every computer a workspace is on, at <slug> in the workspace's shared folder, for every bot working there`,
            fields: [
                {
                    fieldName: "host_directory_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "host_directories",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "host_directory_workspace_host_directory_fk",
                    },
                },
                {
                    fieldName: "workspace_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "host_directory_workspace_workspace_fk",
                    },
                },
                {
                    fieldName: "access",
                    dataType: "TEXT",
                    options: HostDirectoryAccesses.map((hda) => hda.value),
                    defaultValue: "read-write",
                },
                {
                    fieldName: "gate_deletes",
                    fieldDescription: `Ask the user before a command deletes or moves out anything in the folder: deleting on a host machine can't be undone`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_workspace_link_per_host_directory",
                    constraintName: "A host directory is linked to a workspace once",
                    constraintTableFields: [{ value: "host_directory_id" }, { value: "workspace_id" }],
                },
            ],
            indexes: [
                {
                    indexName: "idx_host_directory_workspaces_workspace_id",
                    indexTableFields: ["workspace_id"],
                },
            ],
        },
        {
            tableName: "host_directory_checks",
            tableDescription: `What a host directory's last check found on one computer: whether the folder is there, and whether each of that computer's bot accounts can read and write in it`,
            fields: [
                {
                    fieldName: "host_directory_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "host_directories",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "host_directory_check_host_directory_fk",
                    },
                },
                {
                    fieldName: "computer_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "computers",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "host_directory_check_computer_fk",
                    },
                },
                {
                    fieldName: "last_check",
                    fieldDescription: `What the check found, per account (JSON: src/types HostDirectoryCheck)`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "checked_at",
                    fieldDescription: `When the check ran, in milliseconds`,
                    dataType: "INTEGER",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_check_per_host_directory_computer",
                    constraintName: "A host directory is checked once per computer",
                    constraintTableFields: [{ value: "host_directory_id" }, { value: "computer_id" }],
                },
            ],
        },
        {
            tableName: "host_directory_grants",
            tableDescription: `The bot accounts a host directory's folder was given access for (ACL entries, applied by Cobble when it is mounted, so every bot that sees it can read and write)`,
            fields: [
                {
                    fieldName: "host_directory_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "host_directories",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "host_directory_grant_host_directory_fk",
                    },
                },
                {
                    fieldName: "uids",
                    fieldDescription: `The accounts it was granted to, by uid (JSON array)`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "granted_at",
                    fieldDescription: `When access was last given, in milliseconds`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "error",
                    fieldDescription: `Why giving access failed, when it did (the folder's own permissions are then the user's to set)`,
                    dataType: "TEXT",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_grant_per_host_directory",
                    constraintName: "A host directory's access is granted once",
                    constraintTableFields: [{ value: "host_directory_id" }],
                },
            ],
        },
        {
            tableName: "harness_providers",
            fields: [
                {
                    fieldName: "kind",
                    fieldDescription: `Which provider preset this is`,
                    dataType: "TEXT",
                    options: HarnessProviderKinds.map((hpk) => hpk.value),
                },
                {
                    fieldName: "name",
                    dataType: "TEXT",
                },
                {
                    fieldName: "base_url",
                    fieldDescription: `API base URL, e.g. https://openrouter.ai/api/v1`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "api_key",
                    fieldDescription: `API key, encrypted with ENCRYPTION_KEY. Never sent to the client`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "enabled",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "context_length",
                    fieldDescription: `Context window, in tokens, for the models this provider lists without one of their own (a custom provider lists ids only). The sync writes it into harness_models.context_length; null leaves them unknown`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "parameters",
                    fieldDescription: `JSON array of the generation settings this provider's models are offered, for the models whose own list carries none (a custom provider lists ids only). Null follows the preset's or host's own list; an empty array means it takes none`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "last_synced_at",
                    fieldDescription: `Unix timestamp of the last model list sync`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "sync_error",
                    fieldDescription: `Why the last model list sync failed, if it did`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "cli_account",
                    fieldDescription: `A CLI provider's account in the companion: the folder its sign-in lives in (32 hex characters, made by the app at sign-in). Null is the companion's default login, which only one row per CLI may use`,
                    dataType: "TEXT",
                },
            ],
        },
        {
            tableName: "harness_models",
            fields: [
                {
                    fieldName: "provider_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "harness_providers",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "harness_model_provider_fk",
                    },
                },
                {
                    fieldName: "slug",
                    fieldDescription: `The provider's model id, e.g. deepseek/deepseek-v4.1-flash:free`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "name",
                    dataType: "TEXT",
                },
                {
                    fieldName: "free",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
                {
                    fieldName: "available",
                    fieldDescription: `0 once the provider stops listing it`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "input_modalities",
                    fieldDescription: `JSON array, e.g. ["text","image"]`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "output_modalities",
                    fieldDescription: `JSON array, e.g. ["text"], ["speech"], ["image"]`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "supports_tools",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
                {
                    fieldName: "context_length",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "max_output_tokens",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "voices",
                    fieldDescription: `JSON array of voice names, for speech models`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "supported_parameters",
                    fieldDescription: `JSON array of the request fields the model takes (OpenRouter's supported_parameters), so only the generation settings it honors are offered`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "intelligence_score",
                    fieldDescription: `Artificial Analysis intelligence index`,
                    dataType: "REAL",
                },
                {
                    fieldName: "agentic_score",
                    fieldDescription: `Artificial Analysis agentic index`,
                    dataType: "REAL",
                },
                {
                    fieldName: "released_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "expires_at",
                    fieldDescription: `When the provider retires the model`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "last_seen_at",
                    fieldDescription: `Unix timestamp of the last sync that listed it`,
                    dataType: "INTEGER",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_model_slug_per_provider",
                    constraintName: "A provider lists a model once",
                    constraintTableFields: [
                        { value: "provider_id" },
                        { value: "slug" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_harness_models_free_available",
                    indexTableFields: ["free", "available"],
                },
            ],
        },
        {
            tableName: "harness_settings",
            fields: [
                {
                    fieldName: "harness",
                    dataType: "TEXT",
                    options: Harnesses.map((h) => h.value),
                    unique: true,
                },
                {
                    fieldName: "model_id",
                    fieldDescription: `harness_models row picked by a super admin. Null picks automatically. Not a foreign key, so removing a provider leaves the setting`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "provider_id",
                    fieldDescription: `harness_providers row this harness is limited to (its pick and automatic picks). Null: any provider. Not a foreign key; removing the provider clears it`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "fallback",
                    fieldDescription: `When the picked model fails, try the automatic picks`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "enabled",
                    fieldDescription: `0 turns the harness off. Text is always on`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "options",
                    fieldDescription: `Harness options, e.g. {"voice":"george"} for speech`,
                    dataType: "TEXT",
                    json: true,
                },
            ],
        },
        {
            tableName: "bot_harness_settings",
            fields: [
                {
                    fieldName: "bot_id",
                    fieldDescription: `The worker bot that overrides the default. The coordinator always uses the defaults`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_harness_settings_bot_fk",
                    },
                },
                {
                    fieldName: "harness",
                    dataType: "TEXT",
                    options: Harnesses.map((h) => h.value),
                },
                {
                    fieldName: "model_id",
                    fieldDescription: `harness_models row picked for this bot. Null picks automatically. Not a foreign key, like harness_settings`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "provider_id",
                    fieldDescription: `harness_providers row this bot's harness is limited to. Null: any provider. Not a foreign key, like harness_settings`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "fallback",
                    fieldDescription: `When the picked model fails, try the automatic picks`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "enabled",
                    fieldDescription: `0 turns the harness off for this bot. Text is always on`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "options",
                    fieldDescription: `Harness options, e.g. {"voice":"george"} for speech`,
                    dataType: "TEXT",
                    json: true,
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_setting_per_bot_harness",
                    constraintName: "A bot overrides a harness once",
                    constraintTableFields: [
                        { value: "bot_id" },
                        { value: "harness" },
                    ],
                },
            ],
        },
        {
            tableName: "workspace_harness_settings",
            tableDescription: `A workspace's models. Bots there with none of their own use these instead of the defaults`,
            fields: [
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The workspace`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName:
                            "workspace_harness_settings_workspace_fk",
                    },
                },
                {
                    fieldName: "harness",
                    dataType: "TEXT",
                    options: Harnesses.map((h) => h.value),
                },
                {
                    fieldName: "model_id",
                    fieldDescription: `harness_models row picked for this workspace. Null picks automatically. Not a foreign key, like harness_settings`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "provider_id",
                    fieldDescription: `harness_providers row this workspace's harness is limited to. Null: any provider. Not a foreign key, like harness_settings`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "fallback",
                    fieldDescription: `When the picked model fails, try the automatic picks`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "enabled",
                    fieldDescription: `0 turns the harness off in this workspace. Text is always on`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "options",
                    fieldDescription: `Harness options, e.g. {"voice":"george"} for speech`,
                    dataType: "TEXT",
                    json: true,
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_setting_per_workspace_harness",
                    constraintName: "A workspace overrides a harness once",
                    constraintTableFields: [
                        { value: "workspace_id" },
                        { value: "harness" },
                    ],
                },
            ],
        },
        {
            tableName: "mcp_servers",
            tableDescription: `MCP servers bots can use (Settings, under MCPs). Per bot (bot_mcp_servers), per workspace (workspace_mcp_servers) or every bot (all_bots). Private: headers and env may hold literal secrets`,
            fields: [
                {
                    fieldName: "name",
                    dataType: "TEXT",
                },
                {
                    fieldName: "slug",
                    fieldDescription: `Prefixes its tools' names (<slug>__<tool>). Unique`,
                    dataType: "TEXT",
                    unique: true,
                },
                {
                    fieldName: "description",
                    dataType: "TEXT",
                },
                {
                    fieldName: "transport",
                    dataType: "TEXT",
                    options: McpTransports.map((t) => t.value),
                    defaultValue: "remote",
                },
                {
                    fieldName: "url",
                    fieldDescription: `remote: the server's MCP endpoint`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "headers",
                    fieldDescription: `remote: request headers, {"Authorization":"Bearer {{env.KEY}}"}. Values are templates`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "auth_scheme",
                    fieldDescription: `remote: how its authorization was set up (none, bearer, header), so the form reads it back the same way. The token itself is in headers`,
                    dataType: "TEXT",
                    options: McpAuthSchemes.map((s) => s.value),
                    defaultValue: "none",
                },
                {
                    fieldName: "auth_header",
                    fieldDescription: `remote: the header an "header" scheme's token goes in (X-API-Key), empty otherwise`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "oauth",
                    fieldDescription: `remote, auth_scheme oauth: the sign-in's client registration, tokens, PKCE verifier and state, as encrypted JSON. Never leaves the server`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "oauth_signed_in_at",
                    fieldDescription: `Unix ms the OAuth sign-in last got tokens, null while signed out`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "command",
                    fieldDescription: `stdio: the command that starts the server, run with the host's shell in DATA_DIR/mcp/<id>`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "setup_command",
                    fieldDescription: `stdio: installs what the command needs. Runs before the first start and again whenever it changes`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "env",
                    fieldDescription: `stdio: the only environment the server gets (besides PATH and HOME), {"GITHUB_TOKEN":"{{env.GITHUB_TOKEN}}"}. Values are templates`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "excluded_tools",
                    fieldDescription: `Tool names (the server's own) bots don't get`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "tools_cache",
                    fieldDescription: `The server's tools as last listed ([{name, description, input_schema}]). Runs build their tools from it and connect on the first call`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "all_bots",
                    fieldDescription: `1 gives it to every bot, the coordinator included`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
                {
                    fieldName: "enabled",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: McpServerStatuses.map((s) => s.value),
                    defaultValue: "untested",
                },
                {
                    fieldName: "last_error",
                    dataType: "TEXT",
                },
                {
                    fieldName: "last_synced_at",
                    fieldDescription: `Unix ms of the last tool listing`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `Who created it. Not a foreign key: it belongs to the install`,
                    dataType: "INTEGER",
                },
            ],
        },
        {
            tableName: "browsers",
            tableDescription: `A user's own running browser, reached over a browser MCP server they run beside it (Settings, under Browsers). It only ever serves its owner's runs, since it holds their logins. Private: headers may hold a token`,
            fields: [
                {
                    fieldName: "user_id",
                    fieldDescription: `The owner, and the only user whose runs get it. Not a foreign key: deleting a user deletes these explicitly`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "name",
                    dataType: "TEXT",
                },
                {
                    fieldName: "slug",
                    fieldDescription: `Prefixes its tools' names (<slug>__<tool>). Unique per user`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "description",
                    dataType: "TEXT",
                },
                {
                    fieldName: "url",
                    fieldDescription: `The browser MCP server's HTTP endpoint. Never a template, and checked by assertBrowserUrl`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "headers",
                    fieldDescription: `Encrypted JSON of request headers, e.g. a token its proxy wants. Never a template`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "excluded_tools",
                    fieldDescription: `Tool names (the server's own) bots don't get`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "tools_cache",
                    fieldDescription: `The server's tools as last listed ([{name, description, input_schema}]). Runs build their tools from it and connect on the first call`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "enabled",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "allow_routines",
                    fieldDescription: `1 lets its owner's routines use it. Hook calls and crew requests never do`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: McpServerStatuses.map((s) => s.value),
                    defaultValue: "untested",
                },
                {
                    fieldName: "last_error",
                    dataType: "TEXT",
                },
                {
                    fieldName: "last_synced_at",
                    fieldDescription: `Unix ms of the last connection or tool listing`,
                    dataType: "INTEGER",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_browser_slug_per_user",
                    constraintName: "A user's browsers have different slugs",
                    constraintTableFields: [
                        { value: "user_id" },
                        { value: "slug" },
                    ],
                },
            ],
        },
        {
            tableName: "browser_access",
            tableDescription: `One user's choice of where their browsers apply: a row makes a browser available in a scope, and at most one row per user and scope is that scope's default. Adding a browser gives it to no bot until a row says so`,
            fields: [
                {
                    fieldName: "user_id",
                    fieldDescription: `Whose choice it is. Not a foreign key: deleting a user deletes these explicitly`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "browser_id",
                    fieldDescription: `Null means the computer's browser, which is only ever stored as a default, to win over a wider scope's`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot it applies to; with workspace_id null too, all of the user's bots. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The workspace it applies to. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "is_default",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
            ],
            indexes: [
                {
                    indexName: "idx_browser_access_user_id",
                    indexTableFields: ["user_id"],
                },
            ],
        },
        {
            tableName: "connector_connections",
            tableDescription: `One provider account this install is connected with (Settings, under Connectors), several per provider: Composio Personal and Composio Work each have their own key, and each lists the apps that key's account holds. A connection is made by a super admin, never by the cron`,
            fields: [
                {
                    fieldName: "name",
                    fieldDescription: `Shown, e.g. Composio Work. Names the connection's apps and distinguishes two of the same provider`,
                    dataType: "TEXT",
                    unique: true,
                },
                {
                    fieldName: "provider",
                    fieldDescription: `Which provider (Composio, ...). Several connections may use the same one`,
                    dataType: "TEXT",
                    options: ConnectorProviders.map((provider) => provider.value),
                },
                {
                    fieldName: "api_key",
                    fieldDescription: `The provider's key for this connection, encrypted: a provider project or org key, so two connections are two separate accounts (Composio Personal, Composio Work). Never read out of the database except to build a provider adapter`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    fieldDescription: `untested before the first sync, ready when the provider listed its apps, error when it refused`,
                    dataType: "TEXT",
                    options: ConnectorStatuses.map((status) => status.value),
                    defaultValue: "untested",
                },
                {
                    fieldName: "last_error",
                    fieldDescription: `Why the last sync failed, secrets blanked out`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "last_synced_at",
                    fieldDescription: `Unix ms of the last app listing`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The super admin who connected it, and the person to tell when the provider refuses its key`,
                    dataType: "INTEGER",
                },
            ],
        },
        {
            tableName: "connectors",
            tableDescription: `One external app this install offers its bots (Settings, under Connectors): a provider's app (Composio's Gmail, Slack, ...) whose tools bots call through an account the run's user connected. Global (all_bots), per workspace (workspace_connectors) or per bot and user (bot_connectors)`,
            fields: [
                {
                    fieldName: "provider",
                    fieldDescription: `Who hosts the app and its sign-in. Its adapter lives under src/harness/connectors/providers/`,
                    dataType: "TEXT",
                    options: ConnectorProviders.map((provider) => provider.value),
                },
                {
                    fieldName: "connection_id",
                    fieldDescription: `Which connector_connections row this app was read from. A connection's apps are its own, so two Composio connections each have their own Gmail`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "app",
                    fieldDescription: `The provider's own app id, e.g. gmail. One row per connection and app`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "name",
                    fieldDescription: `Shown, e.g. Gmail`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "slug",
                    fieldDescription: `Prefixes its tools' names (<slug>__<tool>). Unique on the install`,
                    dataType: "TEXT",
                    unique: true,
                },
                {
                    fieldName: "description",
                    fieldDescription: `What the app is for, so a user knows whether to attach it`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "logo",
                    fieldDescription: `The app's logo URL as the provider lists it, for the app list`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "auth_config_id",
                    fieldDescription: `The provider's sign-in config to start a connect with, when it keeps more than one per app`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "scopes",
                    fieldDescription: `What signing in asks for, as the provider lists it`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "tools_cache",
                    fieldDescription: `The app's tools as last listed ([{name, description, input_schema}]). Runs build their tools from it and call the provider on demand`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "excluded_tools",
                    fieldDescription: `Tool names (the provider's own) bots don't get`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "all_bots",
                    fieldDescription: `1 makes it global: every run of every user reaches it. Super admins only. Unlike an extension's all_bots, which only seeds new bots, this is live reach`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
                {
                    fieldName: "enabled",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: ConnectorStatuses.map((status) => status.value),
                    defaultValue: "untested",
                },
                {
                    fieldName: "last_error",
                    dataType: "TEXT",
                },
                {
                    fieldName: "last_synced_at",
                    fieldDescription: `Unix ms of the last tool listing`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `Who added it, and the person to tell when the provider refuses its key. Never reach: a connector reaches a run through the three tiers`,
                    dataType: "INTEGER",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_connector_per_app",
                    constraintName: "An install adds a provider's app once",
                    constraintTableFields: [{ value: "provider" }, { value: "app" }],
                },
            ],
        },
        {
            tableName: "bot_connectors",
            tableDescription: `One user's own attachment of a connector to a bot: it reaches that user's runs on that bot and nobody else's. Shared reach is a workspace or global connector, never a bot row. A foreign key on the bot: removing it takes the row`,
            fields: [
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_connectors_bots_fk",
                    },
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `Whose attachment it is, and the only user whose runs get it. Not a foreign key: deleting a user deletes these explicitly`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "connector_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "connectors",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_connectors_connectors_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_connector_attachment_per_bot_user",
                    constraintName: "A user attaches a connector to a bot once",
                    constraintTableFields: [
                        { value: "bot_id" },
                        { value: "user_id" },
                        { value: "connector_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_connectors_connector_id",
                    indexTableFields: ["connector_id"],
                },
            ],
        },
        {
            tableName: "workspace_connectors",
            tableDescription: `Every run in the workspace reaches the connector, whoever runs it and whatever bot it is. Super admins only`,
            fields: [
                {
                    fieldName: "workspace_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_connectors_workspaces_fk",
                    },
                },
                {
                    fieldName: "connector_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "connectors",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_connectors_connectors_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_connector_per_workspace",
                    constraintName: "A workspace gets a connector once",
                    constraintTableFields: [{ value: "workspace_id" }, { value: "connector_id" }],
                },
            ],
            indexes: [
                {
                    indexName: "idx_workspace_connectors_connector_id",
                    indexTableFields: ["connector_id"],
                },
            ],
        },
        {
            tableName: "connector_routers",
            tableDescription: `A router on one connection: a named set of that connection's apps that a run reaches through a few search, schema and execute tools rather than every app tool, so adding apps doesn't fill a bot's context. Given like an app: every bot (all_bots), a workspace (workspace_connector_routers) or a bot for one user (bot_connector_routers). Super admins make and edit them`,
            fields: [
                {
                    fieldName: "connection_id",
                    fieldDescription: `The connector_connections row whose apps it picks from`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "connector_connections",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "connector_routers_connections_fk",
                    },
                },
                {
                    fieldName: "name",
                    fieldDescription: `Shown, e.g. Work apps`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "slug",
                    fieldDescription: `Unique across the install, for logs and the run's note`,
                    dataType: "TEXT",
                    unique: true,
                },
                {
                    fieldName: "description",
                    dataType: "TEXT",
                },
                {
                    fieldName: "all_bots",
                    fieldDescription: `0 or 1: every bot, every user, each with the accounts their run reaches`,
                    dataType: "INTEGER",
                    defaultValue: 0,
                },
                {
                    fieldName: "enabled",
                    dataType: "INTEGER",
                    defaultValue: 1,
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `Who made it. Never reach`,
                    dataType: "INTEGER",
                },
            ],
        },
        {
            tableName: "connector_router_apps",
            tableDescription: `The apps one router reaches. Only apps of the router's own connection`,
            fields: [
                {
                    fieldName: "router_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "connector_routers",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "connector_router_apps_routers_fk",
                    },
                },
                {
                    fieldName: "connector_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "connectors",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "connector_router_apps_connectors_fk",
                    },
                },
                {
                    fieldName: "all_accounts",
                    fieldDescription: `1: every account a run reaches for the app, as for an app given directly. 0: only the accounts picked in connector_router_accounts, which reach every run the router reaches`,
                    dataType: "INTEGER",
                    defaultValue: 1,
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_app_per_router",
                    constraintName: "A router lists an app once",
                    constraintTableFields: [{ value: "router_id" }, { value: "connector_id" }],
                },
            ],
            indexes: [
                {
                    indexName: "idx_connector_router_apps_connector_id",
                    indexTableFields: ["connector_id"],
                },
            ],
        },
        {
            tableName: "bot_connector_routers",
            tableDescription: `One user's own attachment of a router to a bot: it reaches that user's runs on that bot and nobody else's`,
            fields: [
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_connector_routers_bots_fk",
                    },
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `Whose attachment it is, and the only user whose runs get it. Not a foreign key: deleting a user deletes these explicitly`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "router_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "connector_routers",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_connector_routers_routers_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_router_attachment_per_bot_user",
                    constraintName: "A user attaches a router to a bot once",
                    constraintTableFields: [{ value: "bot_id" }, { value: "user_id" }, { value: "router_id" }],
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_connector_routers_router_id",
                    indexTableFields: ["router_id"],
                },
            ],
        },
        {
            tableName: "connector_router_accounts",
            tableDescription: `The accounts a router uses for an app whose connector_router_apps.all_accounts is 0. Each reaches every run the router reaches, acting as its owner`,
            fields: [
                {
                    fieldName: "router_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "connector_routers",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "connector_router_accounts_routers_fk",
                    },
                },
                {
                    fieldName: "account_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "connector_accounts",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "connector_router_accounts_accounts_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_account_per_router",
                    constraintName: "A router lists an account once",
                    constraintTableFields: [{ value: "router_id" }, { value: "account_id" }],
                },
            ],
            indexes: [
                {
                    indexName: "idx_connector_router_accounts_account_id",
                    indexTableFields: ["account_id"],
                },
            ],
        },
        {
            tableName: "workspace_connector_routers",
            tableDescription: `Every run in the workspace reaches the router, with every connected account of its apps, as a workspace's app does. Super admins only`,
            fields: [
                {
                    fieldName: "workspace_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_connector_routers_workspaces_fk",
                    },
                },
                {
                    fieldName: "router_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "connector_routers",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_connector_routers_routers_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_router_per_workspace",
                    constraintName: "A workspace gets a router once",
                    constraintTableFields: [{ value: "workspace_id" }, { value: "router_id" }],
                },
            ],
            indexes: [
                {
                    indexName: "idx_workspace_connector_routers_router_id",
                    indexTableFields: ["router_id"],
                },
            ],
        },
        {
            tableName: "connector_accounts",
            tableDescription: `One user's sign-in to a connector, as the provider keeps it: their work Gmail and their personal one are two rows. A run only ever acts through its own user's accounts, and the value never reaches the model`,
            fields: [
                {
                    fieldName: "connector_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "connectors",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "connector_accounts_connectors_fk",
                    },
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The owner. Not a foreign key: deleting a user deletes these explicitly`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "label",
                    fieldDescription: `What the user calls it, e.g. Work Gmail. Shown to the bot, which is how it knows which account to use`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "slug",
                    fieldDescription: `The account's part of its tools' names when the user has more than one for the app (gmail-work__...). Unique per connector and user`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "provider_account_id",
                    fieldDescription: `The provider's own id for it (Composio's connected_account_id)`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: ConnectorAccountStatuses.map((status) => status.value),
                    defaultValue: "pending",
                },
                {
                    fieldName: "is_default",
                    fieldDescription: `0 or 1, at most one per connector and user: the account a connect card offers first`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
                {
                    fieldName: "all_bots",
                    fieldDescription: `0 or 1: every run may use this account, whoever it belongs to. Off by default, so an account is its owner's alone until it is given out`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
                {
                    fieldName: "connected_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "last_checked_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "last_error",
                    dataType: "TEXT",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_account_slug_per_connector_user",
                    constraintName: "A user's accounts for an app have different slugs",
                    constraintTableFields: [
                        { value: "connector_id" },
                        { value: "user_id" },
                        { value: "slug" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_connector_accounts_user_id",
                    indexTableFields: ["user_id"],
                },
            ],
        },
        {
            tableName: "connector_account_workspaces",
            tableDescription: `A sign-in given to a workspace: every run there may use that account, not only its owner's. Owner or super admin sets it`,
            fields: [
                {
                    fieldName: "account_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "connector_accounts",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "connector_account_workspaces_accounts_fk",
                    },
                },
                {
                    fieldName: "workspace_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "connector_account_workspaces_workspaces_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_workspace_link_per_account",
                    constraintName: "An account is given to a workspace once",
                    constraintTableFields: [{ value: "account_id" }, { value: "workspace_id" }],
                },
            ],
            indexes: [
                {
                    indexName: "idx_connector_account_workspaces_workspace_id",
                    indexTableFields: ["workspace_id"],
                },
            ],
        },
        {
            tableName: "connector_account_bots",
            tableDescription: `A sign-in given to a bot: every run on that bot may use it, not only its owner's. Owner or super admin sets it`,
            fields: [
                {
                    fieldName: "account_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "connector_accounts",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "connector_account_bots_accounts_fk",
                    },
                },
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "connector_account_bots_bots_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_bot_link_per_account",
                    constraintName: "An account is given to a bot once",
                    constraintTableFields: [{ value: "account_id" }, { value: "bot_id" }],
                },
            ],
            indexes: [
                {
                    indexName: "idx_connector_account_bots_bot_id",
                    indexTableFields: ["bot_id"],
                },
            ],
        },
        {
            tableName: "connector_sessions",
            tableDescription: `The provider endpoint one account's tools live at, for one user, cached because creating it costs a provider call and it expires. Never shown: its headers hold the provider's key`,
            fields: [
                {
                    fieldName: "connector_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "connectors",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "connector_sessions_connectors_fk",
                    },
                },
                {
                    fieldName: "user_id",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "provider_account_id",
                    dataType: "TEXT",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The provider's session id, when it gives one`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "mcp_url",
                    dataType: "TEXT",
                },
                {
                    fieldName: "headers",
                    fieldDescription: `Encrypted JSON of the headers that endpoint wants (a provider key). Never a value a run or a page may read`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "expires_at",
                    fieldDescription: `Unix ms. Past it the row is replaced, never reused`,
                    dataType: "INTEGER",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_session_per_account",
                    constraintName: "One cached endpoint per connector, user and account",
                    constraintTableFields: [
                        { value: "connector_id" },
                        { value: "user_id" },
                        { value: "provider_account_id" },
                    ],
                },
            ],
        },
        {
            tableName: "connector_requests",
            tableDescription: `A connect link the user hasn't finished yet, so the card in its message reads whether it is still waiting. Created by the app when a call finds no account, never by a bot`,
            fields: [
                {
                    fieldName: "connector_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "connectors",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "connector_requests_connectors_fk",
                    },
                },
                {
                    fieldName: "user_id",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot whose conversation raised it, for the message that wakes it when the link is done. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_session_id",
                    fieldDescription: `The conversation the card sits in, which the wake message goes to. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "account_id",
                    fieldDescription: `The account this link reconnects, 0 for a new one. A finished sign-in updates that row in place, so a dead account keeps its label and namespace`,
                    dataType: "INTEGER",
                    defaultValue: 0,
                },
                {
                    fieldName: "label",
                    fieldDescription: `The account label the user typed, or the one the card suggested`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "url",
                    fieldDescription: `The provider's connect link. A flow link for this user only, never put in a message's text`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "provider_account_id",
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: ConnectorRequestStatuses.map((status) => status.value),
                    defaultValue: "pending",
                },
                {
                    fieldName: "expires_at",
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_connector_requests_connector_user",
                    indexTableFields: ["connector_id", "user_id"],
                },
            ],
        },
        {
            tableName: "custom_tools",
            tableDescription: `Tools bots can call (Settings, under Tools): an HTTP request, a script on a computer, or a prompt. Per bot (bot_custom_tools), per workspace (workspace_custom_tools) or every bot (all_bots)`,
            fields: [
                {
                    fieldName: "name",
                    fieldDescription: `What the model calls it: snake_case, unique, never a built-in tool's name`,
                    dataType: "TEXT",
                    unique: true,
                },
                {
                    fieldName: "description",
                    fieldDescription: `What the model reads to decide when to call it`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "kind",
                    dataType: "TEXT",
                    options: CustomToolKinds.map((k) => k.value),
                },
                {
                    fieldName: "parameters",
                    fieldDescription: `JSON schema (an object) of its arguments`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "config",
                    fieldDescription: `Per kind. http: {method, url, headers, body, timeout_ms}; script: {language, code, timeout_ms}; prompt: {prompt}. Text fields are templates ({{args.x}}, {{env.KEY}})`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "all_bots",
                    fieldDescription: `1 gives it to every bot, the coordinator included`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
                {
                    fieldName: "enabled",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "status",
                    fieldDescription: `How its last run went (a bot's call or a try). Reset to untested when it's edited`,
                    dataType: "TEXT",
                    options: CustomToolStatuses.map((s) => s.value),
                    defaultValue: "untested",
                },
                {
                    fieldName: "last_error",
                    dataType: "TEXT",
                },
                {
                    fieldName: "last_checked_at",
                    fieldDescription: `Unix ms of its last run`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `Who created it. Not a foreign key: it belongs to the install`,
                    dataType: "INTEGER",
                },
            ],
        },
        {
            tableName: "skills",
            tableDescription: `Runbooks bots follow (Settings, under Skills). A bot sees each one's name and description and reads the whole body only when it loads it with load_skill. Per bot (bot_skills), per workspace (workspace_skills) or every bot (all_bots)`,
            fields: [
                {
                    fieldName: "name",
                    fieldDescription: `What the settings page calls it, e.g. "Weekly SEO report"`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "slug",
                    fieldDescription: `What a bot passes to load_skill: lowercase letters, numbers and hyphens. Unique`,
                    dataType: "TEXT",
                    unique: true,
                },
                {
                    fieldName: "description",
                    fieldDescription: `The one line a bot reads to decide whether the skill applies`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "body",
                    fieldDescription: `The runbook itself, markdown. Read only when a bot loads the skill`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "all_bots",
                    fieldDescription: `1 gives it to every bot, the coordinator included`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
                {
                    fieldName: "enabled",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `Who created it. Not a foreign key: it belongs to the install`,
                    dataType: "INTEGER",
                },
            ],
        },
        {
            tableName: "extension_proposals",
            tableDescription: `An MCP server, custom tool or skill the coordinator proposed adding or changing, waiting for the super admin to confirm or reject it from the chat. Nothing is saved, connected or run until they confirm: the card shows where it sends, which envs it reads (saved or missing), for a skill what its runbook tells bots to do and what changed, and the bot's background check`,
            fields: [
                {
                    fieldName: "kind",
                    fieldDescription: `mcp (a remote MCP server), tool (a custom tool) or skill (a runbook)`,
                    dataType: "TEXT",
                    options: ["mcp", "tool", "skill"],
                },
                {
                    fieldName: "extension_id",
                    fieldDescription: `The server or tool it changes, null for a new one. Not a foreign key: a deleted one makes the proposal fail on confirm`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "name",
                    fieldDescription: `The server's or tool's name, for the chip`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "data",
                    fieldDescription: `JSON: the whole server, tool or skill as it would be saved (SaveMcpServerRequest, SaveCustomToolRequest or SaveSkillRequest)`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "research",
                    fieldDescription: `The bot's background check, markdown: who publishes it, whether it's official, what it needs`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "sources",
                    fieldDescription: `JSON array of the URLs the background check read`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "status",
                    dataType: "TEXT",
                    options: [
                        "pending",
                        "confirmed",
                        "rejected",
                        "replaced",
                        "failed",
                    ],
                    defaultValue: "pending",
                },
                {
                    fieldName: "outcome",
                    fieldDescription: `What happened on confirm (saved, connected, keys missing) or why it failed`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "result_id",
                    fieldDescription: `The server or tool it saved, once confirmed`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "expires_at",
                    fieldDescription: `A pending proposal can't be confirmed after this (Unix ms)`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "decided_at",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The super admin whose conversation it was proposed in`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot that proposed it (the coordinator). Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The conversation it was proposed in, where the outcome is reported. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The session's workspace, null for the bot's own chat. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
        },
        {
            tableName: "bot_mcp_servers",
            tableDescription: `A bot that gets an MCP server's tools everywhere it works`,
            fields: [
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_mcp_servers_bots_fk",
                    },
                },
                {
                    fieldName: "mcp_server_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "mcp_servers",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_mcp_servers_mcp_servers_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_mcp_server_per_bot",
                    constraintName: "A bot gets an MCP server once",
                    constraintTableFields: [
                        { value: "bot_id" },
                        { value: "mcp_server_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_mcp_servers_mcp_server_id",
                    indexTableFields: ["mcp_server_id"],
                },
            ],
        },
        {
            tableName: "workspace_mcp_servers",
            tableDescription: `Every bot in the workspace gets the MCP server's tools there`,
            fields: [
                {
                    fieldName: "workspace_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_mcp_servers_workspaces_fk",
                    },
                },
                {
                    fieldName: "mcp_server_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "mcp_servers",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_mcp_servers_mcp_servers_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_mcp_server_per_workspace",
                    constraintName: "A workspace gets an MCP server once",
                    constraintTableFields: [
                        { value: "workspace_id" },
                        { value: "mcp_server_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_workspace_mcp_servers_mcp_server_id",
                    indexTableFields: ["mcp_server_id"],
                },
            ],
        },
        {
            tableName: "bot_custom_tools",
            tableDescription: `A bot that gets a custom tool everywhere it works`,
            fields: [
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_custom_tools_bots_fk",
                    },
                },
                {
                    fieldName: "custom_tool_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "custom_tools",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_custom_tools_custom_tools_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_custom_tool_per_bot",
                    constraintName: "A bot gets a custom tool once",
                    constraintTableFields: [
                        { value: "bot_id" },
                        { value: "custom_tool_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_custom_tools_custom_tool_id",
                    indexTableFields: ["custom_tool_id"],
                },
            ],
        },
        {
            tableName: "workspace_custom_tools",
            tableDescription: `Every bot in the workspace gets the custom tool there`,
            fields: [
                {
                    fieldName: "workspace_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_custom_tools_workspaces_fk",
                    },
                },
                {
                    fieldName: "custom_tool_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "custom_tools",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName:
                            "workspace_custom_tools_custom_tools_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_custom_tool_per_workspace",
                    constraintName: "A workspace gets a custom tool once",
                    constraintTableFields: [
                        { value: "workspace_id" },
                        { value: "custom_tool_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_workspace_custom_tools_custom_tool_id",
                    indexTableFields: ["custom_tool_id"],
                },
            ],
        },
        {
            tableName: "bot_skills",
            tableDescription: `A bot that gets a skill everywhere it works`,
            fields: [
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_skills_bots_fk",
                    },
                },
                {
                    fieldName: "skill_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "skills",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_skills_skills_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_skill_per_bot",
                    constraintName: "A bot gets a skill once",
                    constraintTableFields: [
                        { value: "bot_id" },
                        { value: "skill_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_skills_skill_id",
                    indexTableFields: ["skill_id"],
                },
            ],
        },
        {
            tableName: "workspace_skills",
            tableDescription: `Every bot in the workspace gets the skill there`,
            fields: [
                {
                    fieldName: "workspace_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_skills_workspaces_fk",
                    },
                },
                {
                    fieldName: "skill_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "skills",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "workspace_skills_skills_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_skill_per_workspace",
                    constraintName: "A workspace gets a skill once",
                    constraintTableFields: [
                        { value: "workspace_id" },
                        { value: "skill_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_workspace_skills_skill_id",
                    indexTableFields: ["skill_id"],
                },
            ],
        },
        {
            tableName: "knowledgebases",
            tableDescription: `Collections of documents bots search before they answer (Settings, under Knowledgebases): retrieval over the install's one embedding model. Per bot (bot_knowledgebases), per workspace (workspace_knowledgebases) or every bot (all_bots)`,
            fields: [
                {
                    fieldName: "name",
                    fieldDescription: `What the settings page and the composer call it, e.g. "Product handbook"`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "description",
                    fieldDescription: `The one line a bot reads to know what it holds and when to search it`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "all_bots",
                    fieldDescription: `1 gives it to every bot, the coordinator included`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
                {
                    fieldName: "enabled",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `Who created it. Not a foreign key: it belongs to the install`,
                    dataType: "INTEGER",
                },
            ],
        },
        {
            tableName: "knowledgebase_documents",
            tableDescription: `One document in a knowledgebase: an uploaded file (bytes in private media) or text written in. Chunked and embedded by the ingest worker`,
            fields: [
                {
                    fieldName: "knowledgebase_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "knowledgebases",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName:
                            "knowledgebase_documents_knowledgebases_fk",
                    },
                },
                {
                    fieldName: "name",
                    dataType: "TEXT",
                },
                {
                    fieldName: "source",
                    dataType: "TEXT",
                    options: KnowledgebaseDocumentSources.map((s) => s.value),
                    defaultValue: "file",
                },
                {
                    fieldName: "media_id",
                    fieldDescription: `The uploaded file's private \`media\` row (a file document). Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "content",
                    fieldDescription: `The text of a text document, markdown`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "mime_type",
                    dataType: "TEXT",
                },
                {
                    fieldName: "size",
                    fieldDescription: `Bytes`,
                    dataType: "INTEGER",
                    defaultValue: 0,
                },
                {
                    fieldName: "chunk_count",
                    dataType: "INTEGER",
                    defaultValue: 0,
                },
                {
                    fieldName: "embedding_model",
                    fieldDescription: `The model its vectors came from, null when it's searchable by words only. A change of the install's embedding model calls for a re-index`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "ingested_at",
                    fieldDescription: `Unix ms of its last ingest, null while it waits`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "ingest_error",
                    dataType: "TEXT",
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `Who added it. Not a foreign key`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_knowledgebase_documents_knowledgebase_id",
                    indexTableFields: ["knowledgebase_id"],
                },
            ],
        },
        {
            tableName: "knowledgebase_chunks",
            tableDescription: `A piece of a knowledgebase document's text, the unit a search returns. Replaced whole when the document is ingested again`,
            fields: [
                {
                    fieldName: "document_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "knowledgebase_documents",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "knowledgebase_chunks_documents_fk",
                    },
                },
                {
                    fieldName: "knowledgebase_id",
                    fieldDescription: `Copied from the document, so a search filters without a join`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "chunk_index",
                    dataType: "INTEGER",
                },
                {
                    fieldName: "text",
                    dataType: "TEXT",
                },
                {
                    fieldName: "token_estimate",
                    fieldDescription: `A rough count (characters / 4)`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_knowledgebase_chunks_document_id",
                    indexTableFields: ["document_id", "chunk_index"],
                },
                {
                    indexName: "idx_knowledgebase_chunks_knowledgebase_id",
                    indexTableFields: ["knowledgebase_id"],
                },
            ],
        },
        {
            tableName: "knowledgebase_vectors",
            tableDescription: `sqlite-vec vectors of knowledgebase chunks, \`AppData.EmbeddingDimensions\` wide, from the install's embedding model. A vec0 table is only recreated with \`bunx bun-sqlite schema --vector\`, so the entrypoint never passes it`,
            isVector: true,
            vectorType: "vec0",
            fields: [
                {
                    fieldName: "embedding",
                    fieldDescription: `Normalized, padded or cut to \`AppData.EmbeddingDimensions\``,
                    dataType: "BLOB",
                    isVector: true,
                    vectorSize: AppData.EmbeddingDimensions,
                },
                {
                    fieldName: "chunk_id",
                    dataType: "INTEGER",
                    sideCar: true,
                },
                {
                    fieldName: "document_id",
                    dataType: "INTEGER",
                    sideCar: true,
                },
                {
                    fieldName: "knowledgebase_id",
                    dataType: "INTEGER",
                    sideCar: true,
                },
            ],
        },
        {
            tableName: "bot_knowledgebases",
            tableDescription: `A bot that searches a knowledgebase everywhere it works`,
            fields: [
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_knowledgebases_bots_fk",
                    },
                },
                {
                    fieldName: "knowledgebase_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "knowledgebases",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_knowledgebases_knowledgebases_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_knowledgebase_per_bot",
                    constraintName: "A bot gets a knowledgebase once",
                    constraintTableFields: [
                        { value: "bot_id" },
                        { value: "knowledgebase_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_knowledgebases_knowledgebase_id",
                    indexTableFields: ["knowledgebase_id"],
                },
            ],
        },
        {
            tableName: "workspace_knowledgebases",
            tableDescription: `Every bot in the workspace searches the knowledgebase there`,
            fields: [
                {
                    fieldName: "workspace_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName:
                            "workspace_knowledgebases_workspaces_fk",
                    },
                },
                {
                    fieldName: "knowledgebase_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "knowledgebases",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName:
                            "workspace_knowledgebases_knowledgebases_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_knowledgebase_per_workspace",
                    constraintName: "A workspace gets a knowledgebase once",
                    constraintTableFields: [
                        { value: "workspace_id" },
                        { value: "knowledgebase_id" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_workspace_knowledgebases_knowledgebase_id",
                    indexTableFields: ["knowledgebase_id"],
                },
            ],
        },
        {
            tableName: "logs",
            fields: [
                {
                    fieldName: "title",
                    fieldDescription: `Log title used for searching and identification`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "category",
                    fieldDescription: `Log category used for filtering`,
                    dataType: "TEXT",
                    options: LogCategories.map((lc) => lc.value),
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `User who triggered the action, if any`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "plain_text",
                    fieldDescription: `Plain text version of the log, full-text searchable`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "markdown",
                    fieldDescription: `Markdown version of the log for formatted viewing`,
                    dataType: "TEXT",
                    markdown: true,
                },
                {
                    fieldName: "html",
                    fieldDescription: `HTML version of the log for frontend rendering`,
                    dataType: "TEXT",
                    html: true,
                },
                {
                    fieldName: "metadata",
                    fieldDescription: `Extra structured log data (ids, values, errors)`,
                    dataType: "TEXT",
                    json: true,
                },
                {
                    fieldName: "ip_address",
                    fieldDescription: `Client IP address that triggered the action, if any`,
                    dataType: "TEXT",
                },
            ],
            indexes: [
                {
                    indexName: "idx_logs_title",
                    indexTableFields: ["title"],
                },
                {
                    indexName: "idx_logs_category_created_at",
                    indexTableFields: ["category", "created_at"],
                },
                {
                    indexName: "idx_logs_user_id",
                    indexTableFields: ["user_id"],
                },
                {
                    indexName: "idx_logs_created_at",
                    indexTableFields: ["created_at"],
                },
            ],
        },
        {
            tableName: "user_presence",
            fields: [
                {
                    fieldName: "user_id",
                    fieldDescription: `The user. One row each`,
                    dataType: "INTEGER",
                    unique: true,
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "user_presence_user_fk",
                    },
                },
                {
                    fieldName: "last_seen_at",
                    fieldDescription: `Unix timestamp of the last open socket or keepalive, for skipping push notifications while the app is open`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_user_presence_last_seen_at",
                    indexTableFields: ["last_seen_at"],
                },
            ],
        },
        {
            tableName: "push_subscriptions",
            fields: [
                {
                    fieldName: "user_id",
                    fieldDescription: `The user the device belongs to`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "push_subscriptions_user_fk",
                    },
                },
                {
                    fieldName: "endpoint",
                    fieldDescription: `The push service URL the browser gave. Unique: one device, one row`,
                    dataType: "TEXT",
                    unique: true,
                },
                {
                    fieldName: "p256dh",
                    fieldDescription: `The subscription's public key`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "auth",
                    fieldDescription: `The subscription's auth secret`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "user_agent",
                    fieldDescription: `What the device said it was, for the settings list`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "platform",
                    fieldDescription: `The browser's platform, for the settings list`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "last_used_at",
                    fieldDescription: `Unix timestamp of the last notification sent to it`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "last_error",
                    fieldDescription: `Why the last send failed, if it did`,
                    dataType: "TEXT",
                },
            ],
            indexes: [
                {
                    indexName: "idx_push_subscriptions_user_id",
                    indexTableFields: ["user_id"],
                },
            ],
        },
        {
            tableName: "envs",
            fields: [
                {
                    fieldName: "key",
                    fieldDescription: `Variable name. One per key and scope (enforced in saveEnv: SQLite unique constraints treat NULL ids as distinct)`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "value",
                    fieldDescription: `Encrypted env value.`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "description",
                    dataType: "TEXT",
                    fieldDescription: `Env description. Can be searched. Bots see it beside the key, never the value`,
                },
                {
                    fieldName: "paradigm",
                    fieldDescription: `Where it applies: general, a workspace, a computer, a single bot, or one user's runs of one bot (user, set from the chat). A user's own beats the bot's, which beats the computer, which beats the workspace, which beats general`,
                    dataType: "TEXT",
                    options: EnvParadigms.map((p) => p.value),
                    defaultValue: "general",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The workspace, for paradigm workspace`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "envs_workspace_fk",
                    },
                },
                {
                    fieldName: "computer_id",
                    fieldDescription: `The computer, for paradigm computer`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "computers",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "envs_computer_fk",
                    },
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot, for paradigm bot or user. Goes with the bot`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "envs_bot_fk",
                    },
                },
                {
                    fieldName: "user_id",
                    fieldDescription: `The user, for paradigm user: only their runs of \`bot_id\` get it, and only they may reveal it. Goes with the user`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "envs_user_fk",
                    },
                },
                {
                    fieldName: "secret",
                    fieldDescription: `1 hides the value once saved (only replaced, never shown) and redacts it from everything bots read`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "expose_to_computers",
                    fieldDescription: `1 puts it in the shell of every computer it applies to. App settings (EnvDict) never are`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
            ],
            indexes: [
                {
                    indexName: "idx_envs_paradigm_key",
                    indexTableFields: ["paradigm", "key"],
                },
            ],
        },
        {
            tableName: "bot_files",
            tableDescription: `A file a bot saved or the user gave it: the catalog row for bytes on the data volume, under \`DATA_DIR/bots/<id>\` or \`DATA_DIR/workspaces/<id>\`. The bytes are a private \`media\` row (paradigm \`bot-file\`), so they're served like other media and deleted with the row. Never on a computer's filesystem`,
            fields: [
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot that wrote or received it. Goes with the bot`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "bot_files_bot_fk",
                    },
                },
                {
                    fieldName: "scope",
                    fieldDescription: `Which directory it's in: a bot's own or a workspace's shared one`,
                    dataType: "TEXT",
                    options: BotFileScopes.map((s) => s.value),
                    defaultValue: "bot",
                },
                {
                    fieldName: "owner_id",
                    fieldDescription: `The bot id (scope bot) or workspace id (scope workspace) owning the directory. Not a foreign key, so a row outlives a workspace but its files are cleaned up with it`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "media_id",
                    fieldDescription: `The private \`media\` row holding the bytes. Not a foreign key: the catalog row can outlive it (a failed cleanup) and is then listed as missing`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "path",
                    fieldDescription: `Path inside the directory, forward slashes, e.g. reports/q3.md`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "name",
                    dataType: "TEXT",
                },
                {
                    fieldName: "folder",
                    fieldDescription: `The folder part of \`path\`, empty at the top`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "mime_type",
                    dataType: "TEXT",
                },
                {
                    fieldName: "media_type",
                    dataType: "TEXT",
                    options: MediaTypes.map((it) => it.value),
                },
                {
                    fieldName: "size",
                    fieldDescription: `Bytes on disk`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "purpose",
                    fieldDescription: `What it is for: an upload, something the bot wrote, a generated image, video, audio or PDF`,
                    dataType: "TEXT",
                    options: BotFilePurposes.map((p) => p.value),
                    defaultValue: "writing",
                },
                {
                    fieldName: "source",
                    fieldDescription: `How it got here: the user attached it to a message, the bot wrote it, or a tool made it`,
                    dataType: "TEXT",
                    options: BotFileSources.map((s) => s.value),
                    defaultValue: "bot-write",
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_file_per_path",
                    constraintName: "One file per directory and path",
                    constraintTableFields: [
                        { value: "scope" },
                        { value: "owner_id" },
                        { value: "path" },
                    ],
                },
            ],
            indexes: [
                {
                    indexName: "idx_bot_files_owner",
                    indexTableFields: ["scope", "owner_id", "folder"],
                },
                {
                    indexName: "idx_bot_files_media_id",
                    indexTableFields: ["media_id"],
                },
            ],
        },
        {
            tableName: "token_usages",
            tableDescription: `One model call that reported its usage: the tokens it spent, on which model and provider, for whom and for what. A bot message's total is the sum of the calls it took; the usage page sums them by model, provider and period`,
            fields: [
                {
                    fieldName: "user_id",
                    fieldDescription: `Whose work it was: the user whose conversation the call ran for`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "users",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "token_usage_user_fk",
                    },
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot it was for, when it was for one`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "token_usage_bot_fk",
                    },
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The workspace the call was in; null for a bot's own chat`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "token_usage_workspace_fk",
                    },
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The conversation it was in`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bot_sessions",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "token_usage_session_fk",
                    },
                },
                {
                    fieldName: "message_id",
                    fieldDescription: `The message it produced, so the thread can show what an answer cost. Null for calls that produce no message (naming a session, embedding a file)`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bot_messages",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "token_usage_message_fk",
                    },
                },
                {
                    fieldName: "job_id",
                    fieldDescription: `The queued job it ran for, when it ran for one`,
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots_queue",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "token_usage_job_fk",
                    },
                },
                {
                    fieldName: "harness",
                    fieldDescription: `What the model was used for: a chat turn, reading media, transcribing, speaking, making an image or a video, embedding`,
                    dataType: "TEXT",
                    options: Harnesses.map((h) => h.value),
                },
                {
                    fieldName: "provider_id",
                    fieldDescription: `The provider that served it. Not a foreign key: it stays readable after the provider is deleted`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "provider_name",
                    fieldDescription: `The provider's name as it was, so a deleted provider still reads`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "model_id",
                    fieldDescription: `The catalog row of the model. Not a foreign key: a model the provider stops listing still counts`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "model_slug",
                    fieldDescription: `The provider's model id, as it was called`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "prompt_tokens",
                    fieldDescription: `Tokens sent: the prompt, the system instructions and the tool results`,
                    dataType: "INTEGER",
                    defaultValue: 0,
                },
                {
                    fieldName: "cached_tokens",
                    fieldDescription: `Of the prompt tokens, how many the provider served from its prompt cache (billed lower), when it reports it`,
                    dataType: "INTEGER",
                    defaultValue: 0,
                },
                {
                    fieldName: "completion_tokens",
                    fieldDescription: `Tokens written back: the answer, its tool calls and its reasoning`,
                    dataType: "INTEGER",
                    defaultValue: 0,
                },
                {
                    fieldName: "cost",
                    fieldDescription: `The provider's price in USD, when it reports one`,
                    dataType: "REAL",
                },
                {
                    fieldName: "settings",
                    fieldDescription: `JSON (\`HarnessCallSettings\`): how the call was made. The generation settings sent (temperature, reasoning effort, max tokens, voice), where they came from, whether the model was picked or automatic, and the models that failed before it`,
                    dataType: "TEXT",
                },
            ],
            indexes: [
                {
                    indexName: "idx_token_usages_created_at",
                    indexTableFields: ["created_at"],
                },
                {
                    indexName: "idx_token_usages_message_id",
                    indexTableFields: ["message_id"],
                },
                {
                    indexName: "idx_token_usages_provider_model",
                    indexTableFields: ["provider_id", "model_slug"],
                },
                {
                    indexName: "idx_token_usages_user_created_at",
                    indexTableFields: ["user_id", "created_at"],
                },
                {
                    indexName: "idx_token_usages_bot_created_at",
                    indexTableFields: ["bot_id", "created_at"],
                },
            ],
        },
        {
            tableName: "harness_call_failures",
            tableDescription: `One model call that failed: which model and provider, what the provider said and how long the model rested, for whom and for what. Attached to the message its job posted (an answer or the failure notice), so the message's details show the models that failed and why. No foreign keys: rows outlive what they point at and go with the logs' retention (\`logs_keep_days\`)`,
            fields: [
                {
                    fieldName: "user_id",
                    fieldDescription: `Whose work it was: the user whose conversation the call ran for. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "bot_id",
                    fieldDescription: `The bot it was for, when it was for one. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "workspace_id",
                    fieldDescription: `The workspace the call was in; null for a bot's own chat. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "session_id",
                    fieldDescription: `The conversation it was in. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "message_id",
                    fieldDescription: `The message its job posted, filled when the job ends (completed or failed). Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "job_id",
                    fieldDescription: `The queued job it ran for, when it ran for one. Not a foreign key`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "harness",
                    fieldDescription: `What the model was used for`,
                    dataType: "TEXT",
                    options: Harnesses.map((h) => h.value),
                },
                {
                    fieldName: "provider_id",
                    fieldDescription: `The provider it was sent to`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "provider_name",
                    fieldDescription: `The provider's name as it was, so a deleted provider still reads`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "model_id",
                    fieldDescription: `The catalog row of the model`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "model_slug",
                    fieldDescription: `The provider's model id, as it was called`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "source",
                    fieldDescription: `How the model was chosen: the setting's pick, one of its fallback models or an automatic pick`,
                    dataType: "TEXT",
                    options: ["pinned", "fallback", "auto"],
                },
                {
                    fieldName: "status",
                    fieldDescription: `The provider's HTTP status, when there was one`,
                    dataType: "INTEGER",
                },
                {
                    fieldName: "error",
                    fieldDescription: `Why it failed: the provider's error as the harness read it, cut at \`AppData.HarnessFailureErrorMaxChars\``,
                    dataType: "TEXT",
                },
                {
                    fieldName: "rests_until",
                    fieldDescription: `Unix ms the model (or its provider) could be tried again, when the failure benched it`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_harness_call_failures_created_at",
                    indexTableFields: ["created_at"],
                },
                {
                    indexName: "idx_harness_call_failures_message_id",
                    indexTableFields: ["message_id"],
                },
                {
                    indexName: "idx_harness_call_failures_job_id",
                    indexTableFields: ["job_id"],
                },
            ],
        },
        {
            tableName: "file_ingest_queue",
            tableDescription: `Knowledgebase documents waiting to have their text chunked and embedded (bot files are never indexed). A queue, so a restart never strands a document and an upload never waits on a model. A finished job is deleted: \`knowledgebase_documents.ingested_at\` and \`ingest_error\` keep the outcome`,
            isQueue: {
                maxAttempts: 3,
                lockTimeout: 10 * 60 * 1000,
                backoff: 30_000,
                deleteOnComplete: true,
            },
            fields: [
                {
                    fieldName: "document_id",
                    fieldDescription: `The \`knowledgebase_documents\` row to (re)ingest`,
                    dataType: "INTEGER",
                },
            ],
            indexes: [
                {
                    indexName: "idx_file_ingest_queue_document_id",
                    indexTableFields: ["document_id"],
                },
            ],
        },
        {
            tableName: "s3_buckets",
            tableDescription: `A bucket on S3 or an S3-compatible service such as Cloudflare R2 (Settings > Storage): where backups can be sent and what bots with access may keep files in`,
            fields: [
                {
                    fieldName: "title",
                    fieldDescription: `What the user calls this entry in the list`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "provider",
                    dataType: "TEXT",
                    options: S3ProviderValues,
                    defaultValue: "aws",
                },
                {
                    fieldName: "endpoint",
                    fieldDescription: `The service's address, e.g. https://<account>.r2.cloudflarestorage.com; empty means Amazon S3 in its region`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "region",
                    dataType: "TEXT",
                    defaultValue: "us-east-1",
                },
                {
                    fieldName: "bucket",
                    fieldDescription: `The bucket's name, made from the install's name by default`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "access_key_id",
                    dataType: "TEXT",
                },
                {
                    fieldName: "secret_access_key",
                    fieldDescription: `Encrypted; never sent back to a client`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "is_primary",
                    fieldDescription: `The bucket backups and bots use when nothing else is picked; at most one`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 0,
                },
                {
                    fieldName: "enabled",
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "backups_enabled",
                    fieldDescription: `Whether backups made here are also sent to this bucket (only the primary one is used)`,
                    dataType: "INTEGER",
                    options: [0, 1],
                    defaultValue: 1,
                },
                {
                    fieldName: "backups_keep",
                    fieldDescription: `How many backups of each kind stay in the bucket; 0 keeps all of them`,
                    dataType: "INTEGER",
                    defaultValue: 10,
                },
                {
                    fieldName: "move_status",
                    fieldDescription: `idle, copying (its content is being copied to the bucket named in move_to; nothing reads or writes it meanwhile) or failed`,
                    dataType: "TEXT",
                    options: [...S3MoveStatuses],
                    defaultValue: "idle",
                },
                {
                    fieldName: "move_to",
                    fieldDescription: `The new name while a rename is unfinished. The bucket named in bucket stays the live one, and is deleted only once everything is copied and checked`,
                    dataType: "TEXT",
                },
                {
                    fieldName: "move_error",
                    dataType: "TEXT",
                },
                {
                    fieldName: "created_by",
                    fieldDescription: `The super admin who added it (not a foreign key: users are kept)`,
                    dataType: "INTEGER",
                },
            ],
        },
        {
            tableName: "s3_bucket_bots",
            tableDescription: `A bot's own access to a bucket, like bot_computers`,
            fields: [
                {
                    fieldName: "bot_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "bots",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "s3_bucket_bot_bot_fk",
                    },
                },
                {
                    fieldName: "s3_bucket_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "s3_buckets",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "s3_bucket_bot_bucket_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_access_per_bot_bucket",
                    constraintName: "A bot gets access to a bucket once",
                    constraintTableFields: [{ value: "bot_id" }, { value: "s3_bucket_id" }],
                },
            ],
            indexes: [
                {
                    indexName: "idx_s3_bucket_bots_bucket_id",
                    indexTableFields: ["s3_bucket_id"],
                },
            ],
        },
        {
            tableName: "s3_bucket_workspaces",
            tableDescription: `Every bot in the workspace gets access to the bucket, like workspace_computers`,
            fields: [
                {
                    fieldName: "workspace_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "workspaces",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "s3_bucket_workspace_workspace_fk",
                    },
                },
                {
                    fieldName: "s3_bucket_id",
                    dataType: "INTEGER",
                    foreignKey: {
                        cascadeDelete: true,
                        destinationTableName: "s3_buckets",
                        destinationTableColumnName: "id",
                        destinationTableColumnType: "INTEGER",
                        foreignKeyName: "s3_bucket_workspace_bucket_fk",
                    },
                },
            ],
            uniqueConstraints: [
                {
                    alias: "one_access_per_workspace_bucket",
                    constraintName: "A workspace gets access to a bucket once",
                    constraintTableFields: [{ value: "workspace_id" }, { value: "s3_bucket_id" }],
                },
            ],
            indexes: [
                {
                    indexName: "idx_s3_bucket_workspaces_bucket_id",
                    indexTableFields: ["s3_bucket_id"],
                },
            ],
        },
        {
            tableName: "app_settings",
            tableDescription: `Install-wide settings the app reads that aren't envs: an env's value is handed to bots and computers, which a storage quota must never be`,
            fields: [
                {
                    fieldName: "key",
                    dataType: "TEXT",
                    unique: true,
                },
                {
                    fieldName: "value",
                    dataType: "TEXT",
                },
            ],
        },
    ],
};

export default schema;
