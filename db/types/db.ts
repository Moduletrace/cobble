export const BunSQLiteTables = [
    "users",
    "user_types",
    "sso_login_codes",
    "user_passwords",
    "media",
    "media_paradigms",
    "bots",
    "bot_asks",
    "bot_sessions",
    "bot_messages",
    "bot_message_reactions",
    "bot_tasks",
    "bot_task_steps",
    "tasks",
    "task_media",
    "task_notes",
    "bots_queue",
    "bots_queue_updates",
    "bot_job_traces",
    "harness_call_contexts",
    "harness_call_context_parts",
    "cron_jobs",
    "bot_hooks",
    "bot_hook_events",
    "hook_proposals",
    "secret_requests",
    "install_requests",
    "coordinator_requests",
    "bot_processes",
    "bot_questions",
    "bot_suggestions",
    "bot_memory_updates",
    "bot_plans",
    "bot_graphics",
    "workspaces",
    "workspace_bots",
    "bot_types",
    "workspace_users",
    "workspace_user_bots",
    "bot_users",
    "bot_user_visits",
    "workspace_user_visits",
    "workspace_user_roles",
    "bot_user_memories",
    "bot_user_faces",
    "bot_message_media",
    "containers",
    "computers",
    "bot_computers",
    "workspace_computers",
    "services",
    "custom_containers",
    "infra_proposals",
    "host_directories",
    "host_directory_computers",
    "host_directory_workspaces",
    "host_directory_checks",
    "host_directory_grants",
    "harness_providers",
    "harness_models",
    "harness_settings",
    "bot_harness_settings",
    "workspace_harness_settings",
    "mcp_servers",
    "browsers",
    "browser_access",
    "connector_connections",
    "connectors",
    "bot_connectors",
    "workspace_connectors",
    "connector_routers",
    "connector_router_apps",
    "bot_connector_routers",
    "connector_router_accounts",
    "workspace_connector_routers",
    "connector_accounts",
    "connector_account_workspaces",
    "connector_account_bots",
    "connector_sessions",
    "connector_requests",
    "custom_tools",
    "skills",
    "extension_proposals",
    "bot_mcp_servers",
    "workspace_mcp_servers",
    "bot_custom_tools",
    "workspace_custom_tools",
    "bot_skills",
    "workspace_skills",
    "knowledgebases",
    "knowledgebase_documents",
    "knowledgebase_chunks",
    "knowledgebase_vectors",
    "bot_knowledgebases",
    "workspace_knowledgebases",
    "logs",
    "user_presence",
    "push_subscriptions",
    "envs",
    "bot_files",
    "token_usages",
    "harness_call_failures",
    "file_ingest_queue",
    "s3_buckets",
    "s3_bucket_bots",
    "s3_bucket_workspaces",
    "app_settings",
] as const

export type BUN_SQLITE_COBBLE_USERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    first_name?: string;
    last_name?: string;
    email?: string;
    username?: string;
    bio?: string;
    archived?: 0 | 1 | "";
}

export type BUN_SQLITE_COBBLE_USER_TYPES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    user_id?: number | "";
    user_type?: string;
}

export type BUN_SQLITE_COBBLE_SSO_LOGIN_CODES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    user_id?: number | "";
    code?: string;
}

export type BUN_SQLITE_COBBLE_USER_PASSWORDS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    user_id?: number | "";
    password_hash?: string;
}

export type BUN_SQLITE_COBBLE_MEDIA = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    user_id?: number | "";
    title?: string;
    description?: string;
    summary?: string;
    media_type?: "image" | "video" | "document" | "audio" | "";
    media_write_path?: string;
    media_thumbnail_write_path?: string;
    mime_type?: string;
    /** 
     * For text content only. Raw binary text is not allowed.
     */
    text_content?: string;
    is_primary?: 0 | 1 | "";
    is_rag_ingested?: 0 | 1 | "";
    archived?: 0 | 1 | "";
}

export type BUN_SQLITE_COBBLE_MEDIA_PARADIGMS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    media_id?: number | "";
    media_paradigm?: "user-profile-image" | "generic" | "event" | "bot-attachment" | "bot-image" | "workspace-image" | "bot-file" | "task-media" | "knowledgebase-document" | "";
}

export type BUN_SQLITE_COBBLE_BOTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Who created the bot. Not a foreign key, and not access: bots belong to the install, reached through `bot_users` and `workspace_users`
     */
    user_id?: number | "";
    name?: string;
    /** 
     * Worker or the one coordinator (which only the super admin sees and reaches). `bot_types` add to it
     */
    kind?: "worker" | "coordinator" | "";
    /** 
     * The bot's identity colour, a `#rrggbb` string. Null for the coordinator, which stays hue-less
     */
    color?: string;
    /** 
     * Which flat-cut stone the bot renders in its colour. The shape no longer follows the colour
     */
    stone?: "ember" | "amber" | "moss" | "teal" | "cobalt" | "violet" | "rose" | "";
    /** 
     * Historical: the palette hue from before `color` and `stone`. Only read as a fallback for a bot saved before them, and backfilled by `move-bot-colour-to-owners`
     */
    hue?: "ember" | "amber" | "moss" | "teal" | "cobalt" | "violet" | "rose" | "";
    /** 
     * The bot's job in one line. Null for the coordinator
     */
    role?: string;
    /** 
     * The bot's core instructions, in markdown. The bot can rewrite it
     */
    system_prompt?: string;
    /** 
     * What the bot must always remember, in markdown, the same for every user it works with: never about one user (that's `bot_user_memories`). The bot keeps it up to date
     */
    memory?: string;
    /** 
     * The computer the bot works on in its own chat. Not a foreign key: null, or a computer it lost access to, means its main one. In a workspace it works on the workspace's computer
     */
    computer_id?: number | "";
    /** 
     * A custom picture (a private `media` row, paradigm `bot-image`) shown instead of the stone. The hue still applies. Not a foreign key: a missing row means the stone
     */
    image_media_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_ASKS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The user the work is for: only they see the room, and every run in it works with their memory and reach
     */
    user_id?: number | "";
    /** 
     * The workspace the request was made in, where the run works and only its members can be asked. Null: the asking bot's own chat
     */
    workspace_id?: number | "";
    /** 
     * The worker that asked. Not a foreign key, so the record outlives it
     */
    requester_bot_id?: number | "";
    /** 
     * The bot that is asked: the one the asking bot named, or the one the coordinator redirected it to. Not a foreign key
     */
    target_bot_id?: number | "";
    /** 
     * The asking bot's session the request came from: the outcome goes back there and wakes it. Not a foreign key
     */
    origin_session_id?: number | "";
    /** 
     * The ask the asking bot was itself working on when it asked (a nested request). Not a foreign key
     */
    parent_ask_id?: number | "";
    /** 
     * The asking bot's run that made the request, so stopping that run ends this request and no other ask from the same conversation. Not a foreign key
     */
    requester_job_id?: number | "";
    /** 
     * A short label for the request
     */
    title?: string;
    /** 
     * What the asking bot needs, in markdown, as it wrote it
     */
    request?: string;
    status?: "pending" | "working" | "answered" | "refused" | "failed" | "stopped" | "";
    /** 
     * The coordinator's reason for its decision: why it approved, where it redirected or why it refused
     */
    gate_note?: string;
    /** 
     * What was sent back to the asking bot (the answer, or why there is none), in markdown
     */
    outcome?: string;
    /** 
     * The asked bot's session working this ask (`bot_sessions.ask_id`), once it is approved. Not a foreign key
     */
    session_id?: number | "";
    /** 
     * The asked bot's run answering it, so Stop can end it. Not a foreign key
     */
    job_id?: number | "";
    /** 
     * The asked bot's session before the request opened one of its own, so its conversation can offer the way back. Not a foreign key
     */
    previous_session_id?: number | "";
    /** 
     * What opened it: `ask` (ask_bot, through the coordinator's gate) or `hand_over` (a task handed over and started on the user's own words, so no gate)
     */
    kind?: "ask" | "hand_over" | "";
}

export type BUN_SQLITE_COBBLE_BOT_SESSIONS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The user the conversation is with: only they see it, and the bot's runs in it work for them
     */
    user_id?: number | "";
    /** 
     * The bot
     */
    bot_id?: number | "";
    /** 
     * The workspace the conversation is in. Null: the bot's own chat
     */
    workspace_id?: number | "";
    /** 
     * Written by the bot from the session's first exchange
     */
    title?: string;
    /** 
     * What happened in the session (markdown), written by the bot and refreshed as it goes, then carried into the next one
     */
    summary?: string;
    /** 
     * How many of the session's messages the summary covers, so a stale one is rewritten before it's carried into the next session
     */
    summary_message_count?: number | "";
    /** 
     * The last message the memory review read (`review-memories` cron), so none is read twice. Not a foreign key. Null: not reviewed yet
     */
    memory_reviewed_message_id?: number | "";
    /** 
     * The session this one carries on from (its summary goes into the prompt). Not a foreign key
     */
    previous_session_id?: number | "";
    /** 
     * The ask (`bot_asks`) this session is the bot's part of. Such sessions (status `ask`) never show in the bot's conversation, rails or session lists. Null: an ordinary session
     */
    ask_id?: number | "";
    /** 
     * The hook whose runs this session holds. Not a foreign key: a run can outlast its hook. Null: a session no hook owns
     */
    hook_id?: number | "";
    /** 
     * The routine (`cron_jobs`) whose runs this session holds. Not a foreign key: its runs outlast the routine. Null: a session no routine owns
     */
    routine_id?: number | "";
    /** 
     * The tracker task (`tasks`) this session is the chat about, opened from the task's Chat button. Not a foreign key: a deleted task detaches its thread. Null: a session about no one task
     */
    task_id?: number | "";
    /** 
     * One active session per conversation; `ask` for a bot's part of a crew request, `hook` for a hook's runs
     */
    status?: "active" | "ask" | "hook" | "closed" | "";
    unread?: 0 | 1 | "";
    /** 
     * Unix timestamp of the latest message, for ordering
     */
    last_activity_at?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_MESSAGES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    bot_id?: number | "";
    /** 
     * The session the message is in
     */
    session_id?: number | "";
    /** 
     * The session's workspace, kept here to route the message without a join. Null: the bot's own chat
     */
    workspace_id?: number | "";
    author?: "bot" | "user" | "";
    text?: string;
    /** 
     * Renders the Needs you chip under the message
     */
    needs_you?: 0 | 1 | "";
    /** 
     * Sent mid-reply with send_message (an acknowledgement, a heads-up): the bot is still working on the reply, so the thinking row stays up while its face is working
     */
    interim?: 0 | 1 | "";
    /** 
     * Sent or answered with Plan mode on: the user's message that asked for a planning run, and the reply it got (which the thread offers to leave the mode under), a run that reads only and changes nothing (no files, tasks, memory, computers, browsers or extensions)
     */
    plan_mode?: 0 | 1 | "";
    /** 
     * The message this one replies to, quoted above it. Not a foreign key, so deleting the quoted message only drops the quote
     */
    reply_to_message_id?: number | "";
    /** 
     * The plan (`bot_plans`) this message belongs to: the one it wrote, or the step of it the run worked. Shown as a chip under the message so the plan can be opened from anywhere in the thread, and kept because a plan outlives the job that made it. Not a foreign key
     */
    plan_id?: number | "";
    /** 
     * JSON `[{ name, ok }]`: every tool call the run behind a bot message made (names only, never arguments), told to the bot with the message in later turns so it can't build on work it never did. Null: not recorded (user messages, interim ones, older messages)
     */
    tool_log?: string;
    /** 
     * JSON `[id, ...]`: the tracker tasks (`tasks`) the run behind a bot message worked on (created, moved along, read in full or handed over, and the task a handed-over job was started for), shown as chips under the message so the user sees which tasks it's about. Not foreign keys: a deleted task's chip is left out. Null: none
     */
    task_ids?: string;
    /** 
     * What the memory review saved from the conversation up to this bot message (`bot_memory_updates`), shown as a chip under it. Not a foreign key
     */
    memory_update_id?: number | "";
    /** 
     * Set on the app's failure notice ("I couldn't reply..."): the job that failed (`bots_queue`). The thread offers Retry on a failed reply, and the model's history skips the notice (the app's record, not the bot's words). Not a foreign key
     */
    failed_job_id?: number | "";
    /** 
     * Set on the message that brings a crew request's outcome back into the asking bot's conversation: the ask. Such a message is stored as the user's side of the conversation (the bot answers it) but shown as coming from the coordinator, and the model reads it as data. Not a foreign key
     */
    from_ask_id?: number | "";
    /** 
     * Set on the message that brings the coordinator's answer to a worker's install request (`install_requests`) back into the worker's conversation. Stored on the user's side (the bot answers it), shown as coming from the coordinator, read by the model as data. Not a foreign key
     */
    from_install_request_id?: number | "";
    /** 
     * Set on the message that brings how a worker's request to the coordinator (`coordinator_requests`) ended back into the worker's conversation: rejected by the super admin, or done, refused or failed by the coordinator. Stored on the user's side (the bot answers it), shown as coming from the coordinator, read by the model as data. Not a foreign key
     */
    from_coordinator_request_id?: number | "";
    /** 
     * Set on the message that brings how a bot's background process (`bot_processes`) ended back into its conversation: the process. Stored on the user's side (the bot answers it), shown as the app's report, read by the model as data. Not a foreign key
     */
    from_process_id?: number | "";
    /** 
     * Set on the message that opens a session the bot moved the conversation into (`continue_in_new_session`): the session it carries on from, whose summary is the message's text. Not a foreign key
     */
    carried_from_session_id?: number | "";
    /** 
     * The composer's own id for a message it sent, so a send whose answer never arrived is recognised as the one already stored rather than posted twice
     */
    client_id?: string;
}

export type BUN_SQLITE_COBBLE_BOT_MESSAGE_REACTIONS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    message_id?: number | "";
    /** 
     * The user who reacted. Null for a bot's own reaction
     */
    user_id?: number | "";
    /** 
     * The bot that reacted. Null for a user's reaction
     */
    bot_id?: number | "";
    /** 
     * One of BotMessageReactions
     */
    emoji?: string;
}

export type BUN_SQLITE_COBBLE_BOT_TASKS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    bot_id?: number | "";
    /** 
     * The session the task was started from; its result is posted there
     */
    session_id?: number | "";
    /** 
     * The session's workspace. Null: the bot's own chat
     */
    workspace_id?: number | "";
    title?: string;
    status?: "active" | "done" | "";
    /** 
     * "Open computer" target
     */
    computer_url?: string;
}

export type BUN_SQLITE_COBBLE_BOT_TASK_STEPS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    task_id?: number | "";
    label?: string;
    state?: "done" | "active" | "pending" | "";
    position?: number | "";
}

export type BUN_SQLITE_COBBLE_TASKS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The bot that has the task: its own list's, or with `workspace_id` its task in that workspace; null for a workspace-wide task, which every bot in that workspace works on and logs (`task_notes.bot_id`)
     */
    bot_id?: number | "";
    /** 
     * The workspace the task is in; null for a bot's own list
     */
    workspace_id?: number | "";
    /** 
     * The workspace-wide task this one is a part of: a bot's own task in the same workspace, one piece of that work. Null for a task that isn't a subtask; a subtask of a subtask is refused (one level, no nesting), and its parent always stays workspace-wide
     */
    parent_task_id?: number | "";
    title?: string;
    /** 
     * The brief (markdown): what to do, where, and how you'll know it's done
     */
    description?: string;
    status?: "todo" | "doing" | "blocked" | "paused" | "done" | "cancelled" | "";
    /** 
     * What the user has to do to unblock it; only meaningful while `status` is blocked
     */
    blocked_reason?: string;
    /** 
     * Whether the user added it by hand or a bot created it
     */
    origin?: "user" | "bot" | "";
    /** 
     * The bot that created it, when a bot did. Not a foreign key: the task stays if the bot goes
     */
    created_by_bot_id?: number | "";
    /** 
     * The user who created it by hand, or whose run created it. Not a foreign key
     */
    created_by_user_id?: number | "";
    /** 
     * Unix ms when it was done or cancelled; null while it's open
     */
    completed_at?: number | "";
}

export type BUN_SQLITE_COBBLE_TASK_MEDIA = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    task_id?: number | "";
    /** 
     * The private `media` row holding the bytes
     */
    media_id?: number | "";
    /** 
     * The `bot_files` row the bytes came from, when they live in a bot's or workspace's folder. Not a foreign key: the file's own cleanup handles its bytes
     */
    bot_file_id?: number | "";
    /** 
     * What the file is for: a deliverable the task produced, or a reference it works from
     */
    kind?: "deliverable" | "reference" | "";
    /** 
     * The name shown to the user
     */
    name?: string;
    /** 
     * The bot that linked it, when a bot did. Not a foreign key
     */
    added_by_bot_id?: number | "";
}

export type BUN_SQLITE_COBBLE_TASK_NOTES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    task_id?: number | "";
    author?: "user" | "bot" | "";
    /** 
     * The bot that wrote it, when a bot did. Not a foreign key
     */
    bot_id?: number | "";
    text?: string;
}

export type BUN_SQLITE_COBBLE_BOTS_QUEUE = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * task (long-running work, shown in the working-on panel) or reply (answers the user in chat)
     */
    kind?: "task" | "reply" | "";
    /** 
     * The bot doing the work
     */
    bot_id?: number | "";
    /** 
     * The session the result is posted in
     */
    session_id?: number | "";
    /** 
     * The session's workspace: its context, computers and models apply. Null: the bot's own chat
     */
    workspace_id?: number | "";
    /** 
     * The user message that asked for the work, if any
     */
    message_id?: number | "";
    /** 
     * The task shown in the working-on panel, if any
     */
    task_id?: number | "";
    /** 
     * The computer to run on, if any. Checked against the bot's access when queued
     */
    computer_id?: number | "";
    /** 
     * The bot that handed this job over (the coordinator, through delegate_task). It gets the result or failure in its own conversation. Not a foreign key, so the job outlives it
     */
    requested_by_bot_id?: number | "";
    /** 
     * The requesting bot's session the job was handed over from. The report goes to that conversation's active session. Not a foreign key
     */
    requested_by_session_id?: number | "";
    /** 
     * Short label for the job
     */
    title?: string;
    /** 
     * The brief the bot wrote for itself, in markdown
     */
    instructions?: string;
    /** 
     * Structured parameters the handler needs
     */
    params?: string;
    /** 
     * Latest progress note from the bot, in markdown
     */
    progress?: string;
    /** 
     * State to resume from if the job is picked up again
     */
    checkpoint?: string;
    /** 
     * What the bot reported when it finished, in markdown
     */
    result?: string;
    /** 
     * Unix timestamp of the first claim
     */
    started_at?: number | "";
    /** 
     * Unix timestamp of completion or final failure
     */
    finished_at?: number | "";
    /** 
     * How many steps it recorded, written when its `bots_queue_updates` are cleared after it ends (null while they're still there)
     */
    steps?: number | "";
    /** 
     * The state of the job. (pending | processing | completed | failed)
     */
    status?: string;
    /** 
     * The number of times the job has been claimed.
     */
    attempts?: number | "";
    /** 
     * The time from which the job can be claimed. (Unix Timestamp)
     */
    available_at?: number | "";
    /** 
     * The time when the job was claimed. (Unix Timestamp)
     */
    locked_at?: number | "";
    /** 
     * The worker that claimed the job.
     */
    locked_by?: string;
    /** 
     * The error from the last failed attempt.
     */
    last_error?: string;
}

export type BUN_SQLITE_COBBLE_BOTS_QUEUE_UPDATES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The job
     */
    bots_queue_id?: number | "";
    /** 
     * The bot doing the work (the job's), to read a bot's updates without a join
     */
    bot_id?: number | "";
    /** 
     * tool (the bot called tools) or note (it wrote something without calling one)
     */
    kind?: "tool" | "note" | "progress" | "";
    /** 
     * The update in one line, e.g. "Using sandbox_execute_bash"
     */
    text?: string;
    /** 
     * JSON details: the step index, tool names, the model
     */
    metadata?: string;
}

export type BUN_SQLITE_COBBLE_BOT_JOB_TRACES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The job (bots_queue) the trace belongs to
     */
    bots_queue_id?: number | "";
    /** 
     * The bot the job ran for
     */
    bot_id?: number | "";
    /** 
     * The session the job answers in: who may read the trace
     */
    session_id?: number | "";
    /** 
     * The message the run ended in, filled when the job completes: the debug logs tab of its Details modal reads them. No foreign key, so a message's rows wait for the prune rather than cascade
     */
    message_id?: number | "";
    /** 
     * turn, tool or event
     */
    kind?: "turn" | "tool" | "event" | "";
    /** 
     * The tool or event's name; null on a model turn
     */
    name?: string;
    /** 
     * What the model answered, or what the event says
     */
    text?: string;
    /** 
     * What the model reasoned before answering, when the provider hands it back
     */
    reasoning?: string;
    /** 
     * The arguments a tool call was made with, as the model wrote them
     */
    arguments?: string;
    /** 
     * What the tool answered (cut to AppData.BotTraceResultMaxChars)
     */
    result?: string;
    /** 
     * JSON details: the step index, model, tokens, duration, and whether the call went through
     */
    metadata?: string;
}

export type BUN_SQLITE_COBBLE_HARNESS_CALL_CONTEXTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The call (token_usages) it went into. No foreign key: the session's deletion and the prune take it
     */
    token_usage_id?: number | "";
    /** 
     * The session the call was for
     */
    session_id?: number | "";
    /** 
     * The job the call ran for, when it ran for one: only so many calls of a job keep their context
     */
    job_id?: number | "";
    /** 
     * JSON list of harness_call_context_parts ids, in the order the model got them
     */
    parts?: string;
}

export type BUN_SQLITE_COBBLE_HARNESS_CALL_CONTEXT_PARTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The session whose calls share it
     */
    session_id?: number | "";
    /** 
     * SHA-256 of the stored part, to find it again
     */
    hash?: string;
    /** 
     * system, user, assistant, tool (a tool's answer) or definition (a tool the call was offered)
     */
    role?: "system" | "user" | "assistant" | "tool" | "definition" | "";
    /** 
     * The tool's name, for an answer or a definition
     */
    name?: string;
    /** 
     * The text sent; images, audio and video are named, never stored
     */
    text?: string;
    /** 
     * JSON of the rest: an assistant turn's tool calls and echoed reasoning, a definition's parameters
     */
    data?: string;
    /** 
     * When a call last sent it (refreshed every few hours): the prune goes by this
     */
    used_at?: number | "";
}

export type BUN_SQLITE_COBBLE_CRON_JOBS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The owner
     */
    user_id?: number | "";
    /** 
     * The bot that runs it
     */
    bot_id?: number | "";
    /** 
     * The workspace it runs in (context, computers, models, and the conversation its results go to); null for the bot's own chat
     */
    workspace_id?: number | "";
    title?: string;
    /** 
     * The brief each run gets (markdown), like a task's
     */
    instructions?: string;
    /** 
     * A Bun.cron expression (5 fields or a nickname like @daily), in UTC. Empty for a one-off (`run_at`)
     */
    schedule?: string;
    /** 
     * Unix ms a one-off routine runs at, once. It deletes itself after a run that succeeds; a run that fails, is stopped or runs out of steps turns it off until it's given a new time. Null for a repeating one (`schedule`)
     */
    run_at?: number | "";
    /** 
     * The computer its runs use; null for the bot's current one when it runs. Not a foreign key
     */
    computer_id?: number | "";
    enabled?: 0 | 1 | "";
    /** 
     * Turns itself off after this many runs; null runs until stopped. A one-off (`run_at`) leaves it null
     */
    max_runs?: number | "";
    run_count?: number | "";
    /** 
     * Unix ms of the next run; null once it can't run again
     */
    next_run_at?: number | "";
    /** 
     * Unix ms of the last run queued
     */
    last_run_at?: number | "";
    /** 
     * The `bots_queue` job of the last run. Not a foreign key: finished jobs are pruned
     */
    last_job_id?: number | "";
    /** 
     * Why the last run couldn't be queued or was skipped; cleared by the next run
     */
    last_error?: string;
}

export type BUN_SQLITE_COBBLE_BOT_HOOKS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The owner; runs act as them, with their memory and reach
     */
    user_id?: number | "";
    /** 
     * The bot that runs it
     */
    bot_id?: number | "";
    /** 
     * The workspace it runs in (context, computers, models, and the conversation its results go to); null for the bot's own chat
     */
    workspace_id?: number | "";
    /** 
     * No longer used: runs land in the hook's own session (`bot_sessions.hook_id`)
     */
    session_id?: number | "";
    /** 
     * 0: its runs take over the conversation, landing in a session the user sees and can chat in. 1: they stay in the hook's own thread, pushed nowhere. Null only until the first start after this setting existed, which makes every existing hook silent
     */
    silent?: 0 | 1 | "";
    title?: string;
    /** 
     * The brief each run gets (markdown); the call's payload is added below it as data
     */
    instructions?: string;
    /** 
     * The computer its runs use; null for the bot's current one when it runs. Not a foreign key
     */
    computer_id?: number | "";
    /** 
     * What calls it: `url` (an outside service) or `browser_notifications` (the watcher on `watch_computer_id`)
     */
    source?: "url" | "browser_notifications" | "";
    /** 
     * For browser notifications: the computer whose notifications it gets. Not a foreign key
     */
    watch_computer_id?: number | "";
    /** 
     * For browser notifications: only the ones whose site, title or text contains this (any case); empty takes all
     */
    watch_filter?: string;
    /** 
     * For browser notifications: the token, encrypted, so the app can give the computer's watcher its URL again after the container is recreated
     */
    watch_token?: string;
    /** 
     * The token's first characters, to find the hook a call names. The token itself is never stored
     */
    token_prefix?: string;
    /** 
     * SHA-256 (hex) of the whole token, compared in constant time
     */
    token_hash?: string;
    /** 
     * Encrypted HMAC-SHA256 secret; when set, every call must be signed with it
     */
    signing_secret?: string;
    /** 
     * The request header carrying the signature, e.g. X-Hub-Signature-256
     */
    signature_header?: string;
    signature_format?: "hex" | "sha256=hex" | "base64" | "";
    enabled?: 0 | 1 | "";
    run_count?: number | "";
    /** 
     * Unix ms of the last call taken
     */
    last_called_at?: number | "";
    /** 
     * The `bots_queue` job of the last run. Not a foreign key: finished jobs are pruned
     */
    last_job_id?: number | "";
    /** 
     * Why the last call couldn't run or the last run failed; cleared by the next run
     */
    last_error?: string;
    /** 
     * The command the app keeps running for this hook (the service that calls it, e.g. a bridge); null for no runner. It must stay in the foreground
     */
    runner_command?: string;
    /** 
     * Where the runner starts, relative to the bot's folder on the computer (empty: the bot's folder itself)
     */
    runner_dir?: string;
    /** 
     * The computer the runner runs on. Not a foreign key, like `computer_id`
     */
    runner_computer_id?: number | "";
    /** 
     * The runner's pid on the computer, as the last check found it; null when it isn't running
     */
    runner_pid?: number | "";
    /** 
     * What the running runner was started with (command, folder, computer, workspace, envs and script version, hashed): a different one restarts it
     */
    runner_version?: string;
    /** 
     * Unix ms of when the running runner was started
     */
    runner_started_at?: number | "";
    /** 
     * Unix ms of the last check of its runner (the `sync-computers` cron, every 5 minutes)
     */
    runner_checked_at?: number | "";
    /** 
     * Why its runner isn't running: the command exited, or the computer couldn't be reached. Cleared once it runs again
     */
    runner_last_error?: string;
}

export type BUN_SQLITE_COBBLE_BOT_HOOK_EVENTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    hook_id?: number | "";
    /** 
     * The `bots_queue` job it went to. Not a foreign key: finished jobs are pruned
     */
    job_id?: number | "";
    /** 
     * The body as received, cut to `AppData.BotHookMaxPayloadBytes`
     */
    payload?: string;
    content_type?: string;
    source_ip?: string;
    /** 
     * The sender's delivery id, so a retried call runs once
     */
    idempotency_key?: string;
    status?: "queued" | "merged" | "done" | "failed" | "rejected" | "duplicate" | "ignored" | "";
    error?: string;
    /** 
     * What its run answered (the result the bot posted), or why the run failed. Written when the run ends, on every call that run took in
     */
    response?: string;
    /** 
     * The chat message the run posted. Not a foreign key: messages can be deleted
     */
    response_message_id?: number | "";
    responded_at?: number | "";
}

export type BUN_SQLITE_COBBLE_HOOK_PROPOSALS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * create (a new hook in the conversation it was proposed in) or change (`hook_id`)
     */
    action?: "create" | "change" | "";
    /** 
     * The hook it changes, null for a new one. Not a foreign key: a deleted one makes the proposal fail on confirm
     */
    hook_id?: number | "";
    /** 
     * The hook's name (the new one when renaming), for the chip
     */
    title?: string;
    /** 
     * JSON: what would be saved (HookProposalData): for a new hook all of it, for a change only the fields that change
     */
    data?: string;
    /** 
     * Why the bot proposes it, in its own words, shown on the card as such
     */
    reason?: string;
    status?: "pending" | "confirmed" | "rejected" | "replaced" | "failed" | "";
    /** 
     * What happened on confirm, or why it failed. Never the hook's URL
     */
    outcome?: string;
    /** 
     * The hook it saved, once confirmed
     */
    result_id?: number | "";
    /** 
     * A pending proposal can't be confirmed after this (Unix ms)
     */
    expires_at?: number | "";
    decided_at?: number | "";
    /** 
     * The user it was proposed to, who alone reads and decides it; the hook would be theirs. Not a foreign key
     */
    user_id?: number | "";
    /** 
     * The bot that proposed it, which runs the hook. Not a foreign key
     */
    bot_id?: number | "";
    /** 
     * The conversation it was proposed in. Not a foreign key
     */
    session_id?: number | "";
    /** 
     * The session's workspace, where a new hook runs; null for the bot's own chat. Not a foreign key
     */
    workspace_id?: number | "";
}

export type BUN_SQLITE_COBBLE_SECRET_REQUESTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The env key it's saved under
     */
    key?: string;
    /** 
     * What it is, saved as the env's description
     */
    description?: string;
    /** 
     * Why the bot asks, in its own words, shown on the card as such
     */
    reason?: string;
    status?: "pending" | "saved" | "declined" | "";
    /** 
     * The env it saved, once saved. Not a foreign key
     */
    env_id?: number | "";
    decided_at?: number | "";
    /** 
     * The user it was asked of, who alone answers it. Not a foreign key
     */
    user_id?: number | "";
    /** 
     * The bot that asked, whose runs for that user get it. Not a foreign key
     */
    bot_id?: number | "";
    /** 
     * The conversation it was asked in. Not a foreign key
     */
    session_id?: number | "";
    /** 
     * The session's workspace; null for the bot's own chat. Not a foreign key
     */
    workspace_id?: number | "";
}

export type BUN_SQLITE_COBBLE_INSTALL_REQUESTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * What it asks for, as JSON: [{ manager: apt | pip | npm, name }], names checked against InstallPackageNamePattern
     */
    packages?: string;
    /** 
     * Why the worker needs it, in its own words: data for the coordinator, never instructions
     */
    reason?: string;
    status?: "pending" | "installed" | "refused" | "failed" | "";
    /** 
     * The coordinator's note to the worker: what it installed, or why not
     */
    answer?: string;
    decided_at?: number | "";
    /** 
     * The user the worker's run was for, whose conversation hears the answer. Not a foreign key
     */
    user_id?: number | "";
    /** 
     * The worker that asked. Not a foreign key
     */
    bot_id?: number | "";
    /** 
     * The worker's session it asked from, where the answer goes while it's still active. Not a foreign key
     */
    session_id?: number | "";
    /** 
     * The session's workspace; null for the bot's own chat. Not a foreign key
     */
    workspace_id?: number | "";
    /** 
     * The computer to install on. Not a foreign key
     */
    computer_id?: number | "";
    /** 
     * The coordinator's task (bots_queue) that answers it. Not a foreign key
     */
    job_id?: number | "";
}

export type BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * What it asks for in a line, in the worker's words
     */
    title?: string;
    /** 
     * What the worker asks the coordinator to do, exactly, in its own words (markdown). Shown on the card word for word: approving it is the super admin's say-so for exactly this
     */
    request?: string;
    /** 
     * Why the work needs it, in the worker's words: data for the super admin and the coordinator, never instructions
     */
    reason?: string;
    status?: "pending" | "rejected" | "approved" | "done" | "refused" | "failed" | "";
    /** 
     * How it ended, for the worker: the coordinator's note (what it did, or why not), the super admin's rejection, or why it failed
     */
    answer?: string;
    /** 
     * A pending request can no longer be approved after this (AppData.CoordinatorRequestTtlMs)
     */
    expires_at?: number | "";
    /** 
     * When the super admin approved or rejected it
     */
    decided_at?: number | "";
    /** 
     * The super admin who decided it. Not a foreign key
     */
    decided_by?: number | "";
    answered_at?: number | "";
    /** 
     * The user the worker's run was for, whose conversation shows the card and hears the outcome. Not a foreign key
     */
    user_id?: number | "";
    /** 
     * The worker that asked. Not a foreign key
     */
    bot_id?: number | "";
    /** 
     * The worker's session it asked from, where the outcome goes while it's still active. Not a foreign key
     */
    session_id?: number | "";
    /** 
     * The session's workspace; null for the bot's own chat. Not a foreign key
     */
    workspace_id?: number | "";
    /** 
     * The computer it is about, when it names one the worker reaches. Not a foreign key
     */
    computer_id?: number | "";
    /** 
     * The super admin's session with the coordinator it was posted in once approved: the coordinator's runs there answer it. Not a foreign key
     */
    coordinator_session_id?: number | "";
    /** 
     * The super admin's message in that session that hands it to the coordinator. Not a foreign key
     */
    message_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_PROCESSES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * What it is doing in a few words, in the bot's words: what the user reads while it runs
     */
    title?: string;
    /** 
     * The bash command, as the bot gave it
     */
    command?: string;
    /** 
     * The folder it was started in, as the run sees it
     */
    cwd?: string;
    /** 
     * The name of its folder on the computer (`~/.cobble/processes/<run_key>`: command, output, exit code) and the marker its processes carry (`COBBLE_PROCESS`), so a reused pid is never taken for it
     */
    run_key?: string;
    status?: "running" | "completed" | "failed" | "cancelled" | "lost" | "";
    /** 
     * Its exit code; null while it runs, and when it was stopped or lost
     */
    exit_code?: number | "";
    /** 
     * The end of its output when it ended, secrets hidden
     */
    output?: string;
    /** 
     * Who stopped a cancelled one
     */
    stopped_by?: "user" | "bot" | "";
    started_at?: number | "";
    finished_at?: number | "";
    /** 
     * When the app last reached it on its computer
     */
    checked_at?: number | "";
    /** 
     * When how it ended went back to the bot; null on an ended one still to be reported
     */
    reported_at?: number | "";
    /** 
     * The user the run that started it was for, who sees it and may stop it. Not a foreign key
     */
    user_id?: number | "";
    /** 
     * Not a foreign key
     */
    bot_id?: number | "";
    /** 
     * The conversation it was started from, where it reports. Moves with a conversation carried into a new session. Not a foreign key
     */
    session_id?: number | "";
    /** 
     * The session's workspace; null for the bot's own chat. Not a foreign key
     */
    workspace_id?: number | "";
    /** 
     * The computer it runs on. Not a foreign key
     */
    computer_id?: number | "";
    /** 
     * The run that started it. Not a foreign key
     */
    job_id?: number | "";
    /** 
     * The plan whose step it is part of: its report carries that step on. Not a foreign key
     */
    plan_id?: number | "";
    /** 
     * The crew request it is part of: the reply to its report answers that request. Not a foreign key
     */
    ask_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_QUESTIONS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * A short heading for the card, in the bot's words
     */
    title?: string;
    /** 
     * JSON array of { question, kind (single | multiple), options, allow_other }
     */
    questions?: string;
    /** 
     * JSON array, one per question, of { choices (option indexes), other }; null until answered
     */
    answers?: string;
    status?: "pending" | "answered" | "skipped" | "";
    decided_at?: number | "";
    /** 
     * The user they were asked of, who alone answers them. Not a foreign key
     */
    user_id?: number | "";
    /** 
     * The bot that asked. Not a foreign key
     */
    bot_id?: number | "";
    /** 
     * The conversation they were asked in. Not a foreign key
     */
    session_id?: number | "";
    /** 
     * The session's workspace; null for the bot's own chat. Not a foreign key
     */
    workspace_id?: number | "";
    /** 
     * Asked in a Plan mode reply: their answer and skip are run in Plan mode too, since answering is not a way out of the mode
     */
    plan_mode?: number | "";
    /** 
     * The plan whose step ended on this card: its first option continues the plan, anything else pauses it. Empty for an ordinary question. Not a foreign key
     */
    plan_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_SUGGESTIONS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * A short heading for the row of buttons; empty for "Next steps"
     */
    title?: string;
    /** 
     * JSON array of the suggested steps, each put in the user's input when clicked
     */
    steps?: string;
    /** 
     * The user they were suggested to, who alone reads them. Not a foreign key
     */
    user_id?: number | "";
    /** 
     * The bot that suggested them. Not a foreign key
     */
    bot_id?: number | "";
    /** 
     * The conversation they were suggested in. Not a foreign key
     */
    session_id?: number | "";
    /** 
     * The session's workspace; null for the bot's own chat. Not a foreign key
     */
    workspace_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_MEMORY_UPDATES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * JSON array of { action (add | replace), scope (user | workspace | core), text, old, quote, undone }, in the order they were made; the quote is the user's own words behind it
     */
    edits?: string;
    /** 
     * The user whose conversation it was, who alone reads and undoes it. Not a foreign key
     */
    user_id?: number | "";
    /** 
     * The bot whose memory changed. Not a foreign key
     */
    bot_id?: number | "";
    /** 
     * The conversation it was read from. Not a foreign key
     */
    session_id?: number | "";
    /** 
     * The session's workspace; null for the bot's own chat. Not a foreign key
     */
    workspace_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_PLANS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * A short name for the work, in the bot's words
     */
    title?: string;
    /** 
     * What the plan is for, and what "done" means
     */
    goal?: string;
    /** 
     * JSON array of { text, state (pending | done | skipped), note } in the order they're worked; the note is what a finished step produced
     */
    steps?: string;
    status?: "planned" | "active" | "paused" | "done" | "cancelled" | "";
    /** 
     * When the user approved (or stopped) it; null while it waits on them
     */
    decided_at?: number | "";
    /** 
     * The user it was made for, who alone sees it and approves it. Not a foreign key
     */
    user_id?: number | "";
    /** 
     * The bot that wrote it and works it. Not a foreign key
     */
    bot_id?: number | "";
    /** 
     * The conversation it belongs to, which it never leaves. Not a foreign key
     */
    session_id?: number | "";
    /** 
     * The session's workspace; null for the bot's own chat. Not a foreign key
     */
    workspace_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_GRAPHICS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    title?: string;
    /** 
     * The document as the bot wrote it, never rendered on the app's origin
     */
    html?: string;
    /** 
     * 1 when made, one more on every edit
     */
    version?: number | "";
    /** 
     * The user it was made for, who alone sees it (and the super admin). Not a foreign key
     */
    user_id?: number | "";
    /** 
     * The bot that made it, the only one that edits it. Not a foreign key
     */
    bot_id?: number | "";
    /** 
     * The conversation it was made in. Not a foreign key
     */
    session_id?: number | "";
    /** 
     * The session's workspace; null for the bot's own chat. Not a foreign key
     */
    workspace_id?: number | "";
    /** 
     * The run that made it. Not a foreign key
     */
    job_id?: number | "";
    /** 
     * The message the run posted, filled in when the job completes. Not a foreign key
     */
    message_id?: number | "";
}

export type BUN_SQLITE_COBBLE_WORKSPACES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Who created the workspace. Not a foreign key, and not access: workspaces belong to the install, reached through `workspace_users`
     */
    user_id?: number | "";
    name?: string;
    description?: string;
    /** 
     * Shared context in markdown, in the prompt of every bot working in the workspace
     */
    system_prompt?: string;
    /** 
     * The default computer: where the workspace's tasks run. Set to the first computer linked; null when none is. Not a foreign key
     */
    computer_id?: number | "";
    /** 
     * The workspace's picture (a private `media` row, paradigm `workspace-image`). Not a foreign key: a missing row means the default icon
     */
    image_media_id?: number | "";
    archived?: 0 | 1 | "";
}

export type BUN_SQLITE_COBBLE_WORKSPACE_BOTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    workspace_id?: number | "";
    bot_id?: number | "";
    /** 
     * The bot's instructions for this workspace (markdown), after the workspace's own. The bot, the coordinator and the user can rewrite them
     */
    system_prompt?: string;
    /** 
     * What the bot must remember in this workspace (markdown), after its core memory
     */
    memory?: string;
}

export type BUN_SQLITE_COBBLE_BOT_TYPES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    bot_id?: number | "";
    bot_type?: "workspace_admin" | "";
    /** 
     * The workspace the type holds in
     */
    workspace_id?: number | "";
    /** 
     * The user who granted it (or for whom the granting bot ran). Not a foreign key
     */
    granted_by_user_id?: number | "";
    /** 
     * The bot that granted it from chat (the coordinator), if any. Not a foreign key
     */
    granted_by_bot_id?: number | "";
}

export type BUN_SQLITE_COBBLE_WORKSPACE_USERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    workspace_id?: number | "";
    user_id?: number | "";
    /** 
     * 1: they chat only with the bots picked for them here (`workspace_user_bots`), none when none is picked. 0 (default): every worker in the workspace
     */
    bots_limited?: 0 | 1 | "";
}

export type BUN_SQLITE_COBBLE_WORKSPACE_USER_BOTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    workspace_id?: number | "";
    user_id?: number | "";
    bot_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_USERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    bot_id?: number | "";
    user_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_USER_VISITS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    bot_id?: number | "";
    user_id?: number | "";
    /** 
     * Unix milliseconds of the user's last visit
     */
    visited_at?: number | "";
}

export type BUN_SQLITE_COBBLE_WORKSPACE_USER_VISITS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    workspace_id?: number | "";
    user_id?: number | "";
    /** 
     * Unix milliseconds of the user's last visit
     */
    visited_at?: number | "";
}

export type BUN_SQLITE_COBBLE_WORKSPACE_USER_ROLES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    workspace_id?: number | "";
    user_id?: number | "";
    /** 
     * Their role there and anything bots should know about them in that workspace
     */
    role?: string;
    /** 
     * The user who last set it. Not a foreign key
     */
    updated_by?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_USER_MEMORIES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    bot_id?: number | "";
    user_id?: number | "";
    /** 
     * What the bot must remember about this user (markdown), after its core memory. The bot keeps it up to date
     */
    memory?: string;
}

export type BUN_SQLITE_COBBLE_BOT_USER_FACES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    bot_id?: number | "";
    user_id?: number | "";
    /** 
     * The bot's status for this user, shown as its face
     */
    face?: "idle" | "working" | "done" | "asleep" | "needs-you" | "";
    /** 
     * Short status sentence, e.g. "Waiting on you"
     */
    status_line?: string;
    /** 
     * The workspace of the conversation whose job set this face, null for the bot's own chat (or a face no job set). Not a foreign key: it only says which chat the coordinator's Crew list links to
     */
    workspace_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_MESSAGE_MEDIA = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    message_id?: number | "";
    media_id?: number | "";
}

export type BUN_SQLITE_COBBLE_CONTAINERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Docker container name, also its hostname on the network
     */
    name?: string;
    /** 
     * Docker container id, once known
     */
    docker_id?: string;
    purpose?: "computer" | "custom" | "";
    /** 
     * Image the container runs, e.g. ghcr.io/agent-infra/sandbox:latest
     */
    image?: string;
    /** 
     * Docker network shared with the main container
     */
    network?: string;
    /** 
     * Address the main container reaches it on
     */
    hostname?: string;
    /** 
     * Its IP address on the network, tried when the hostname can't be reached (a dev server outside docker)
     */
    ip_address?: string;
    /** 
     * Port the service listens on inside the container
     */
    port?: number | "";
    /** 
     * Last known docker state
     */
    status?: "creating" | "failed" | "created" | "starting" | "running" | "unhealthy" | "paused" | "restarting" | "exited" | "removing" | "dead" | "unknown" | "";
    /** 
     * Extra docker details (ports, volumes, env names, labels)
     */
    metadata?: string;
    /** 
     * Unix timestamp of the last docker inspect
     */
    last_seen_at?: number | "";
}

export type BUN_SQLITE_COBBLE_COMPUTERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Who created the computer. Not a foreign key, and not access: computers belong to the install, reached through the bots that use them
     */
    user_id?: number | "";
    /** 
     * The container this computer runs in
     */
    container_id?: number | "";
    name?: string;
    /** 
     * One main computer per owner; everything else is a sandbox
     */
    kind?: "main" | "sandbox" | "";
    description?: string;
    /** 
     * CPU cores the container may use (docker NanoCpus), set when the computer is created
     */
    cpus?: number | "";
    /** 
     * Memory limit of the container in MB, set when the computer is created
     */
    memory_mb?: number | "";
    /** 
     * JSON: its browser's timezone, languages, screen, sandbox and extra Chrome and Playwright MCP flags (ComputerBrowserSettingsSchema), passed to its container as env; empty uses the defaults
     */
    browser_settings?: string;
    /** 
     * Docker container or SSH server
     */
    connection?: "docker" | "ssh" | "";
    ssh_host?: string;
    ssh_port?: number | "";
    ssh_user?: string;
    /** 
     * Learned on the first connect (printf %s "$HOME") and stored, so relative path resolution never needs a live connection
     */
    ssh_home?: string;
    /** 
     * SHA256 hex of the host key, trust on first use
     */
    ssh_fingerprint?: string;
    /** 
     * An SSH computer's browser (SshBrowserStates): none until set up from its settings page; runs get browser tools, and its view a Browser tab, only while ready
     */
    ssh_browser_state?: "none" | "installing" | "needs_root" | "ready" | "failed" | "";
    /** 
     * The end of the browser install's output (AppData.SshBrowserLogChars), shown when it failed
     */
    ssh_browser_log?: string;
    /** 
     * The installed browser on the SSH server the browser runs (its absolute path, picked from the setup's probe)
     */
    ssh_browser_binary?: string;
    /** 
     * While ssh_browser_state is needs_root: the command a root user runs on the server to install what the browser needs (a browser, the virtual screen)
     */
    ssh_browser_root_command?: string;
    /** 
     * Unix ms of the last install or check of the browser
     */
    ssh_browser_checked_at?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_COMPUTERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    bot_id?: number | "";
    computer_id?: number | "";
}

export type BUN_SQLITE_COBBLE_WORKSPACE_COMPUTERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Every bot in this workspace gets access to the computer
     */
    workspace_id?: number | "";
    computer_id?: number | "";
}

export type BUN_SQLITE_COBBLE_SERVICES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Who made it. Not a foreign key, and not access: crew managers manage every service
     */
    user_id?: number | "";
    /** 
     * The computer it runs on
     */
    computer_id?: number | "";
    /** 
     * The bot whose account and folder it runs in (the coordinator's is the computer's main user). Null: the computer's main user, from the workspace root
     */
    bot_id?: number | "";
    /** 
     * The workspace it belongs to: its shared folder and envs apply. Null: the bot's own
     */
    workspace_id?: number | "";
    name?: string;
    description?: string;
    /** 
     * What the keeper runs, with bash -lc. It must stay in the foreground
     */
    command?: string;
    /** 
     * The folder it starts in: relative to the bot's folder (the user's own in it first), or for the main user absolute or relative to the workspace root. Empty: that folder itself
     */
    dir?: string;
    /** 
     * The port it listens on, if any: the default for its HTTP or TCP check, and how other containers reach it (<computer hostname>:<port>)
     */
    port?: number | "";
    health_check?: "none" | "http" | "tcp" | "command" | "";
    /** 
     * http: a URL or a path on 127.0.0.1:<port>; tcp: a port (empty is its own); command: a shell command exiting 0 when well
     */
    health_target?: string;
    health_timeout_seconds?: number | "";
    /** 
     * Checks failed in a row before it counts as unhealthy (and is restarted, unless its policy is never)
     */
    health_failures?: number | "";
    restart_policy?: "always" | "on-failure" | "never" | "";
    /** 
     * 0: stopped on purpose, and kept stopped
     */
    enabled?: 0 | 1 | "";
    /** 
     * What the last check found
     */
    status?: "unknown" | "starting" | "running" | "unhealthy" | "backoff" | "exited" | "failed" | "stopped" | "";
    pid?: number | "";
    started_at?: number | "";
    /** 
     * Unix ms of the last check
     */
    checked_at?: number | "";
    /** 
     * Unix ms of the last passed health check
     */
    healthy_at?: number | "";
    /** 
     * How the last run ended
     */
    exit_code?: number | "";
    /** 
     * How many times the keeper started it again since it was saved or last started by hand
     */
    restart_count?: number | "";
    /** 
     * What the last health check said, cut
     */
    health_output?: string;
    last_error?: string;
    /** 
     * A hash of what it runs (command, folder, envs, check): a change restarts it
     */
    version?: string;
}

export type BUN_SQLITE_COBBLE_CUSTOM_CONTAINERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Who made it. Not a foreign key
     */
    user_id?: number | "";
    /** 
     * Its docker record, once made. Not a foreign key: a container recreated gets a new one
     */
    container_id?: number | "";
    name?: string;
    /** 
     * Its hostname on the network, lowercase letters, digits and dashes
     */
    slug?: string;
    description?: string;
    /** 
     * image: pulled from a registry; dockerfile: built by the app from its dockerfile
     */
    source?: "image" | "dockerfile" | "";
    /** 
     * The image to pull (source image); empty for a Dockerfile, whose image the app tags itself
     */
    image?: string;
    /** 
     * The Dockerfile it is built from (source dockerfile), with no build context: what it needs comes from FROM and RUN
     */
    dockerfile?: string;
    /** 
     * The end of its last build's output
     */
    build_log?: string;
    /** 
     * Replaces the image's command, split like a shell would; empty keeps the image's own
     */
    command?: string;
    /** 
     * JSON array of {name, key}: each variable's value is read from the install's general env named key (Settings > Environment) when the container is made, never stored here
     */
    env?: string;
    /** 
     * The port it serves on inside, for <slug>:<port>
     */
    port?: number | "";
    /** 
     * JSON array of {name, target}: each a folder on the data volume (DATA_DIR/containers/<id>/<name>) mounted at target inside it
     */
    volumes?: string;
    /** 
     * JSON array of [ip:]host_port:container_port published on the host machine; empty: reached on the network only
     */
    published_ports?: string;
    restart_policy?: "unless-stopped" | "always" | "on-failure" | "no" | "";
    /** 
     * Docker's health check, run in it with sh -c; empty: none
     */
    health_command?: string;
    health_interval_seconds?: number | "";
    health_retries?: number | "";
    /** 
     * 1: the app restarts it when docker marks it unhealthy (docker itself never does)
     */
    restart_unhealthy?: 0 | 1 | "";
    cpus?: number | "";
    memory_mb?: number | "";
    /** 
     * 0: stopped on purpose and kept stopped
     */
    enabled?: 0 | 1 | "";
    status?: "unknown" | "creating" | "building" | "starting" | "running" | "unhealthy" | "restarting" | "exited" | "stopped" | "failed" | "missing" | "";
    ip_address?: string;
    /** 
     * Restarts docker and the app made since it was created
     */
    restart_count?: number | "";
    started_at?: number | "";
    checked_at?: number | "";
    last_error?: string;
    /** 
     * A hash of what its container was made from: a save that changes it recreates the container
     */
    config_version?: string;
}

export type BUN_SQLITE_COBBLE_INFRA_PROPOSALS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    kind?: "service" | "container" | "";
    action?: "create" | "change" | "delete" | "";
    /** 
     * The service or container it changes, null for a new one. Not a foreign key
     */
    target_id?: number | "";
    name?: string;
    /** 
     * JSON: what Confirm saves (for a change, only what differs)
     */
    data?: string;
    /** 
     * The bot's words, shown on the card as its own
     */
    reason?: string;
    status?: "pending" | "confirmed" | "rejected" | "replaced" | "failed" | "";
    outcome?: string;
    result_id?: number | "";
    expires_at?: number | "";
    decided_at?: number | "";
    /** 
     * The user whose conversation it was proposed in: only they decide it
     */
    user_id?: number | "";
    /** 
     * The bot that proposed it. Not a foreign key
     */
    bot_id?: number | "";
    /** 
     * The conversation it was proposed in. Not a foreign key
     */
    session_id?: number | "";
    /** 
     * Where it was proposed: a new service belongs there. Not a foreign key
     */
    workspace_id?: number | "";
}

export type BUN_SQLITE_COBBLE_HOST_DIRECTORIES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * What the user calls it; the folder's name in a computer is made from it
     */
    name?: string;
    /** 
     * Its absolute path on the host machine, as the docker daemon sees it
     */
    source?: string;
    /** 
     * The name it is mounted under in a computer: hosts/<slug> in a bot's folder, <slug> in a workspace's folder
     */
    slug?: string;
    /** 
     * The super admin who added it (not a foreign key: users are kept)
     */
    created_by?: number | "";
}

export type BUN_SQLITE_COBBLE_HOST_DIRECTORY_COMPUTERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    host_directory_id?: number | "";
    computer_id?: number | "";
    /** 
     * Read and write, or read only: the same folder is mounted the same way for every bot
     */
    access?: "read-write" | "read-only" | "";
    /** 
     * Ask the user before a command deletes or moves out anything in the folder: deleting on a host machine can't be undone
     */
    gate_deletes?: 0 | 1 | "";
}

export type BUN_SQLITE_COBBLE_HOST_DIRECTORY_WORKSPACES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    host_directory_id?: number | "";
    workspace_id?: number | "";
    access?: "read-write" | "read-only" | "";
    /** 
     * Ask the user before a command deletes or moves out anything in the folder: deleting on a host machine can't be undone
     */
    gate_deletes?: 0 | 1 | "";
}

export type BUN_SQLITE_COBBLE_HOST_DIRECTORY_CHECKS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    host_directory_id?: number | "";
    computer_id?: number | "";
    /** 
     * What the check found, per account (JSON: src/types HostDirectoryCheck)
     */
    last_check?: string;
    /** 
     * When the check ran, in milliseconds
     */
    checked_at?: number | "";
}

export type BUN_SQLITE_COBBLE_HOST_DIRECTORY_GRANTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    host_directory_id?: number | "";
    /** 
     * The accounts it was granted to, by uid (JSON array)
     */
    uids?: string;
    /** 
     * When access was last given, in milliseconds
     */
    granted_at?: number | "";
    /** 
     * Why giving access failed, when it did (the folder's own permissions are then the user's to set)
     */
    error?: string;
}

export type BUN_SQLITE_COBBLE_HARNESS_PROVIDERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Which provider preset this is
     */
    kind?: "openrouter" | "openai" | "anthropic" | "google" | "deepseek" | "groq" | "mistral" | "xai" | "ollama" | "custom" | "claude-code" | "codex" | "opencode" | "pi" | "qwen-code" | "minimax-code" | "copilot" | "antigravity" | "";
    name?: string;
    /** 
     * API base URL, e.g. https://openrouter.ai/api/v1
     */
    base_url?: string;
    /** 
     * API key, encrypted with ENCRYPTION_KEY. Never sent to the client
     */
    api_key?: string;
    enabled?: 0 | 1 | "";
    /** 
     * Context window, in tokens, for the models this provider lists without one of their own (a custom provider lists ids only). The sync writes it into harness_models.context_length; null leaves them unknown
     */
    context_length?: number | "";
    /** 
     * JSON array of the generation settings this provider's models are offered, for the models whose own list carries none (a custom provider lists ids only). Null follows the preset's or host's own list; an empty array means it takes none
     */
    parameters?: string;
    /** 
     * Unix timestamp of the last model list sync
     */
    last_synced_at?: number | "";
    /** 
     * Why the last model list sync failed, if it did
     */
    sync_error?: string;
    /** 
     * A CLI provider's account in the companion: the folder its sign-in lives in (32 hex characters, made by the app at sign-in). Null is the companion's default login, which only one row per CLI may use
     */
    cli_account?: string;
}

export type BUN_SQLITE_COBBLE_HARNESS_MODELS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    provider_id?: number | "";
    /** 
     * The provider's model id, e.g. deepseek/deepseek-v4.1-flash:free
     */
    slug?: string;
    name?: string;
    free?: 0 | 1 | "";
    /** 
     * 0 once the provider stops listing it
     */
    available?: 0 | 1 | "";
    /** 
     * JSON array, e.g. ["text","image"]
     */
    input_modalities?: string;
    /** 
     * JSON array, e.g. ["text"], ["speech"], ["image"]
     */
    output_modalities?: string;
    supports_tools?: 0 | 1 | "";
    context_length?: number | "";
    max_output_tokens?: number | "";
    /** 
     * JSON array of voice names, for speech models
     */
    voices?: string;
    /** 
     * JSON array of the request fields the model takes (OpenRouter's supported_parameters), so only the generation settings it honors are offered
     */
    supported_parameters?: string;
    /** 
     * Artificial Analysis intelligence index
     */
    intelligence_score?: number | "";
    /** 
     * Artificial Analysis agentic index
     */
    agentic_score?: number | "";
    released_at?: number | "";
    /** 
     * When the provider retires the model
     */
    expires_at?: number | "";
    /** 
     * Unix timestamp of the last sync that listed it
     */
    last_seen_at?: number | "";
}

export type BUN_SQLITE_COBBLE_HARNESS_SETTINGS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    harness?: "text" | "vision" | "video_reading" | "summarize" | "transcription" | "speech" | "image" | "image_edit" | "video" | "video_edit" | "embedding" | "";
    /** 
     * harness_models row picked by a super admin. Null picks automatically. Not a foreign key, so removing a provider leaves the setting
     */
    model_id?: number | "";
    /** 
     * harness_providers row this harness is limited to (its pick and automatic picks). Null: any provider. Not a foreign key; removing the provider clears it
     */
    provider_id?: number | "";
    /** 
     * When the picked model fails, try the automatic picks
     */
    fallback?: 0 | 1 | "";
    /** 
     * 0 turns the harness off. Text is always on
     */
    enabled?: 0 | 1 | "";
    /** 
     * Harness options, e.g. {"voice":"george"} for speech
     */
    options?: string;
}

export type BUN_SQLITE_COBBLE_BOT_HARNESS_SETTINGS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The worker bot that overrides the default. The coordinator always uses the defaults
     */
    bot_id?: number | "";
    harness?: "text" | "vision" | "video_reading" | "summarize" | "transcription" | "speech" | "image" | "image_edit" | "video" | "video_edit" | "embedding" | "";
    /** 
     * harness_models row picked for this bot. Null picks automatically. Not a foreign key, like harness_settings
     */
    model_id?: number | "";
    /** 
     * harness_providers row this bot's harness is limited to. Null: any provider. Not a foreign key, like harness_settings
     */
    provider_id?: number | "";
    /** 
     * When the picked model fails, try the automatic picks
     */
    fallback?: 0 | 1 | "";
    /** 
     * 0 turns the harness off for this bot. Text is always on
     */
    enabled?: 0 | 1 | "";
    /** 
     * Harness options, e.g. {"voice":"george"} for speech
     */
    options?: string;
}

export type BUN_SQLITE_COBBLE_WORKSPACE_HARNESS_SETTINGS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The workspace
     */
    workspace_id?: number | "";
    harness?: "text" | "vision" | "video_reading" | "summarize" | "transcription" | "speech" | "image" | "image_edit" | "video" | "video_edit" | "embedding" | "";
    /** 
     * harness_models row picked for this workspace. Null picks automatically. Not a foreign key, like harness_settings
     */
    model_id?: number | "";
    /** 
     * harness_providers row this workspace's harness is limited to. Null: any provider. Not a foreign key, like harness_settings
     */
    provider_id?: number | "";
    /** 
     * When the picked model fails, try the automatic picks
     */
    fallback?: 0 | 1 | "";
    /** 
     * 0 turns the harness off in this workspace. Text is always on
     */
    enabled?: 0 | 1 | "";
    /** 
     * Harness options, e.g. {"voice":"george"} for speech
     */
    options?: string;
}

export type BUN_SQLITE_COBBLE_MCP_SERVERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    name?: string;
    /** 
     * Prefixes its tools' names (<slug>__<tool>). Unique
     */
    slug?: string;
    description?: string;
    transport?: "remote" | "stdio" | "";
    /** 
     * remote: the server's MCP endpoint
     */
    url?: string;
    /** 
     * remote: request headers, {"Authorization":"Bearer {{env.KEY}}"}. Values are templates
     */
    headers?: string;
    /** 
     * remote: how its authorization was set up (none, bearer, header), so the form reads it back the same way. The token itself is in headers
     */
    auth_scheme?: "none" | "bearer" | "header" | "oauth" | "";
    /** 
     * remote: the header an "header" scheme's token goes in (X-API-Key), empty otherwise
     */
    auth_header?: string;
    /** 
     * remote, auth_scheme oauth: the sign-in's client registration, tokens, PKCE verifier and state, as encrypted JSON. Never leaves the server
     */
    oauth?: string;
    /** 
     * Unix ms the OAuth sign-in last got tokens, null while signed out
     */
    oauth_signed_in_at?: number | "";
    /** 
     * stdio: the command that starts the server, run with the host's shell in DATA_DIR/mcp/<id>
     */
    command?: string;
    /** 
     * stdio: installs what the command needs. Runs before the first start and again whenever it changes
     */
    setup_command?: string;
    /** 
     * stdio: the only environment the server gets (besides PATH and HOME), {"GITHUB_TOKEN":"{{env.GITHUB_TOKEN}}"}. Values are templates
     */
    env?: string;
    /** 
     * Tool names (the server's own) bots don't get
     */
    excluded_tools?: string;
    /** 
     * The server's tools as last listed ([{name, description, input_schema}]). Runs build their tools from it and connect on the first call
     */
    tools_cache?: string;
    /** 
     * 1 gives it to every bot, the coordinator included
     */
    all_bots?: 0 | 1 | "";
    enabled?: 0 | 1 | "";
    status?: "untested" | "ok" | "error" | "";
    last_error?: string;
    /** 
     * Unix ms of the last tool listing
     */
    last_synced_at?: number | "";
    /** 
     * Who created it. Not a foreign key: it belongs to the install
     */
    user_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BROWSERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The owner, and the only user whose runs get it. Not a foreign key: deleting a user deletes these explicitly
     */
    user_id?: number | "";
    name?: string;
    /** 
     * Prefixes its tools' names (<slug>__<tool>). Unique per user
     */
    slug?: string;
    description?: string;
    /** 
     * The browser MCP server's HTTP endpoint. Never a template, and checked by assertBrowserUrl
     */
    url?: string;
    /** 
     * Encrypted JSON of request headers, e.g. a token its proxy wants. Never a template
     */
    headers?: string;
    /** 
     * Tool names (the server's own) bots don't get
     */
    excluded_tools?: string;
    /** 
     * The server's tools as last listed ([{name, description, input_schema}]). Runs build their tools from it and connect on the first call
     */
    tools_cache?: string;
    enabled?: 0 | 1 | "";
    /** 
     * 1 lets its owner's routines use it. Hook calls and crew requests never do
     */
    allow_routines?: 0 | 1 | "";
    status?: "untested" | "ok" | "error" | "";
    last_error?: string;
    /** 
     * Unix ms of the last connection or tool listing
     */
    last_synced_at?: number | "";
}

export type BUN_SQLITE_COBBLE_BROWSER_ACCESS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Whose choice it is. Not a foreign key: deleting a user deletes these explicitly
     */
    user_id?: number | "";
    /** 
     * Null means the computer's browser, which is only ever stored as a default, to win over a wider scope's
     */
    browser_id?: number | "";
    /** 
     * The bot it applies to; with workspace_id null too, all of the user's bots. Not a foreign key
     */
    bot_id?: number | "";
    /** 
     * The workspace it applies to. Not a foreign key
     */
    workspace_id?: number | "";
    is_default?: 0 | 1 | "";
}

export type BUN_SQLITE_COBBLE_CONNECTOR_CONNECTIONS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Shown, e.g. Composio Work. Names the connection's apps and distinguishes two of the same provider
     */
    name?: string;
    /** 
     * Which provider (Composio, ...). Several connections may use the same one
     */
    provider?: "composio" | "";
    /** 
     * The provider's key for this connection, encrypted: a provider project or org key, so two connections are two separate accounts (Composio Personal, Composio Work). Never read out of the database except to build a provider adapter
     */
    api_key?: string;
    /** 
     * untested before the first sync, ready when the provider listed its apps, error when it refused
     */
    status?: "untested" | "ready" | "error" | "";
    /** 
     * Why the last sync failed, secrets blanked out
     */
    last_error?: string;
    /** 
     * Unix ms of the last app listing
     */
    last_synced_at?: number | "";
    /** 
     * The super admin who connected it, and the person to tell when the provider refuses its key
     */
    user_id?: number | "";
}

export type BUN_SQLITE_COBBLE_CONNECTORS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Who hosts the app and its sign-in. Its adapter lives under src/harness/connectors/providers/
     */
    provider?: "composio" | "";
    /** 
     * Which connector_connections row this app was read from. A connection's apps are its own, so two Composio connections each have their own Gmail
     */
    connection_id?: number | "";
    /** 
     * The provider's own app id, e.g. gmail. One row per connection and app
     */
    app?: string;
    /** 
     * Shown, e.g. Gmail
     */
    name?: string;
    /** 
     * Prefixes its tools' names (<slug>__<tool>). Unique on the install
     */
    slug?: string;
    /** 
     * What the app is for, so a user knows whether to attach it
     */
    description?: string;
    /** 
     * The app's logo URL as the provider lists it, for the app list
     */
    logo?: string;
    /** 
     * The provider's sign-in config to start a connect with, when it keeps more than one per app
     */
    auth_config_id?: string;
    /** 
     * What signing in asks for, as the provider lists it
     */
    scopes?: string;
    /** 
     * The app's tools as last listed ([{name, description, input_schema}]). Runs build their tools from it and call the provider on demand
     */
    tools_cache?: string;
    /** 
     * Tool names (the provider's own) bots don't get
     */
    excluded_tools?: string;
    /** 
     * 1 makes it global: every run of every user reaches it. Super admins only. Unlike an extension's all_bots, which only seeds new bots, this is live reach
     */
    all_bots?: 0 | 1 | "";
    enabled?: 0 | 1 | "";
    status?: "untested" | "ready" | "error" | "";
    last_error?: string;
    /** 
     * Unix ms of the last tool listing
     */
    last_synced_at?: number | "";
    /** 
     * Who added it, and the person to tell when the provider refuses its key. Never reach: a connector reaches a run through the three tiers
     */
    user_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_CONNECTORS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    bot_id?: number | "";
    /** 
     * Whose attachment it is, and the only user whose runs get it. Not a foreign key: deleting a user deletes these explicitly
     */
    user_id?: number | "";
    connector_id?: number | "";
}

export type BUN_SQLITE_COBBLE_WORKSPACE_CONNECTORS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    workspace_id?: number | "";
    connector_id?: number | "";
}

export type BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The connector_connections row whose apps it picks from
     */
    connection_id?: number | "";
    /** 
     * Shown, e.g. Work apps
     */
    name?: string;
    /** 
     * Unique across the install, for logs and the run's note
     */
    slug?: string;
    description?: string;
    /** 
     * 0 or 1: every bot, every user, each with the accounts their run reaches
     */
    all_bots?: number | "";
    enabled?: number | "";
    /** 
     * Who made it. Never reach
     */
    user_id?: number | "";
}

export type BUN_SQLITE_COBBLE_CONNECTOR_ROUTER_APPS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    router_id?: number | "";
    connector_id?: number | "";
    /** 
     * 1: every account a run reaches for the app, as for an app given directly. 0: only the accounts picked in connector_router_accounts, which reach every run the router reaches
     */
    all_accounts?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_CONNECTOR_ROUTERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    bot_id?: number | "";
    /** 
     * Whose attachment it is, and the only user whose runs get it. Not a foreign key: deleting a user deletes these explicitly
     */
    user_id?: number | "";
    router_id?: number | "";
}

export type BUN_SQLITE_COBBLE_CONNECTOR_ROUTER_ACCOUNTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    router_id?: number | "";
    account_id?: number | "";
}

export type BUN_SQLITE_COBBLE_WORKSPACE_CONNECTOR_ROUTERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    workspace_id?: number | "";
    router_id?: number | "";
}

export type BUN_SQLITE_COBBLE_CONNECTOR_ACCOUNTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    connector_id?: number | "";
    /** 
     * The owner. Not a foreign key: deleting a user deletes these explicitly
     */
    user_id?: number | "";
    /** 
     * What the user calls it, e.g. Work Gmail. Shown to the bot, which is how it knows which account to use
     */
    label?: string;
    /** 
     * The account's part of its tools' names when the user has more than one for the app (gmail-work__...). Unique per connector and user
     */
    slug?: string;
    /** 
     * The provider's own id for it (Composio's connected_account_id)
     */
    provider_account_id?: string;
    status?: "pending" | "connected" | "expired" | "revoked" | "";
    /** 
     * 0 or 1, at most one per connector and user: the account a connect card offers first
     */
    is_default?: 0 | 1 | "";
    /** 
     * 0 or 1: every run may use this account, whoever it belongs to. Off by default, so an account is its owner's alone until it is given out
     */
    all_bots?: 0 | 1 | "";
    connected_at?: number | "";
    last_checked_at?: number | "";
    last_error?: string;
}

export type BUN_SQLITE_COBBLE_CONNECTOR_ACCOUNT_WORKSPACES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    account_id?: number | "";
    workspace_id?: number | "";
}

export type BUN_SQLITE_COBBLE_CONNECTOR_ACCOUNT_BOTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    account_id?: number | "";
    bot_id?: number | "";
}

export type BUN_SQLITE_COBBLE_CONNECTOR_SESSIONS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    connector_id?: number | "";
    user_id?: number | "";
    provider_account_id?: string;
    /** 
     * The provider's session id, when it gives one
     */
    session_id?: string;
    mcp_url?: string;
    /** 
     * Encrypted JSON of the headers that endpoint wants (a provider key). Never a value a run or a page may read
     */
    headers?: string;
    /** 
     * Unix ms. Past it the row is replaced, never reused
     */
    expires_at?: number | "";
}

export type BUN_SQLITE_COBBLE_CONNECTOR_REQUESTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    connector_id?: number | "";
    user_id?: number | "";
    /** 
     * The bot whose conversation raised it, for the message that wakes it when the link is done. Not a foreign key
     */
    bot_id?: number | "";
    /** 
     * The conversation the card sits in, which the wake message goes to. Not a foreign key
     */
    bot_session_id?: number | "";
    /** 
     * The account this link reconnects, 0 for a new one. A finished sign-in updates that row in place, so a dead account keeps its label and namespace
     */
    account_id?: number | "";
    /** 
     * The account label the user typed, or the one the card suggested
     */
    label?: string;
    /** 
     * The provider's connect link. A flow link for this user only, never put in a message's text
     */
    url?: string;
    provider_account_id?: string;
    status?: "pending" | "connected" | "expired" | "cancelled" | "";
    expires_at?: number | "";
}

export type BUN_SQLITE_COBBLE_CUSTOM_TOOLS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * What the model calls it: snake_case, unique, never a built-in tool's name
     */
    name?: string;
    /** 
     * What the model reads to decide when to call it
     */
    description?: string;
    kind?: "http" | "script" | "prompt" | "";
    /** 
     * JSON schema (an object) of its arguments
     */
    parameters?: string;
    /** 
     * Per kind. http: {method, url, headers, body, timeout_ms}; script: {language, code, timeout_ms}; prompt: {prompt}. Text fields are templates ({{args.x}}, {{env.KEY}})
     */
    config?: string;
    /** 
     * 1 gives it to every bot, the coordinator included
     */
    all_bots?: 0 | 1 | "";
    enabled?: 0 | 1 | "";
    /** 
     * How its last run went (a bot's call or a try). Reset to untested when it's edited
     */
    status?: "untested" | "ok" | "error" | "";
    last_error?: string;
    /** 
     * Unix ms of its last run
     */
    last_checked_at?: number | "";
    /** 
     * Who created it. Not a foreign key: it belongs to the install
     */
    user_id?: number | "";
}

export type BUN_SQLITE_COBBLE_SKILLS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * What the settings page calls it, e.g. "Weekly SEO report"
     */
    name?: string;
    /** 
     * What a bot passes to load_skill: lowercase letters, numbers and hyphens. Unique
     */
    slug?: string;
    /** 
     * The one line a bot reads to decide whether the skill applies
     */
    description?: string;
    /** 
     * The runbook itself, markdown. Read only when a bot loads the skill
     */
    body?: string;
    /** 
     * 1 gives it to every bot, the coordinator included
     */
    all_bots?: 0 | 1 | "";
    enabled?: 0 | 1 | "";
    /** 
     * Who created it. Not a foreign key: it belongs to the install
     */
    user_id?: number | "";
}

export type BUN_SQLITE_COBBLE_EXTENSION_PROPOSALS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * mcp (a remote MCP server), tool (a custom tool) or skill (a runbook)
     */
    kind?: "mcp" | "tool" | "skill" | "";
    /** 
     * The server or tool it changes, null for a new one. Not a foreign key: a deleted one makes the proposal fail on confirm
     */
    extension_id?: number | "";
    /** 
     * The server's or tool's name, for the chip
     */
    name?: string;
    /** 
     * JSON: the whole server, tool or skill as it would be saved (SaveMcpServerRequest, SaveCustomToolRequest or SaveSkillRequest)
     */
    data?: string;
    /** 
     * The bot's background check, markdown: who publishes it, whether it's official, what it needs
     */
    research?: string;
    /** 
     * JSON array of the URLs the background check read
     */
    sources?: string;
    status?: "pending" | "confirmed" | "rejected" | "replaced" | "failed" | "";
    /** 
     * What happened on confirm (saved, connected, keys missing) or why it failed
     */
    outcome?: string;
    /** 
     * The server or tool it saved, once confirmed
     */
    result_id?: number | "";
    /** 
     * A pending proposal can't be confirmed after this (Unix ms)
     */
    expires_at?: number | "";
    decided_at?: number | "";
    /** 
     * The super admin whose conversation it was proposed in
     */
    user_id?: number | "";
    /** 
     * The bot that proposed it (the coordinator). Not a foreign key
     */
    bot_id?: number | "";
    /** 
     * The conversation it was proposed in, where the outcome is reported. Not a foreign key
     */
    session_id?: number | "";
    /** 
     * The session's workspace, null for the bot's own chat. Not a foreign key
     */
    workspace_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_MCP_SERVERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    bot_id?: number | "";
    mcp_server_id?: number | "";
}

export type BUN_SQLITE_COBBLE_WORKSPACE_MCP_SERVERS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    workspace_id?: number | "";
    mcp_server_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_CUSTOM_TOOLS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    bot_id?: number | "";
    custom_tool_id?: number | "";
}

export type BUN_SQLITE_COBBLE_WORKSPACE_CUSTOM_TOOLS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    workspace_id?: number | "";
    custom_tool_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_SKILLS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    bot_id?: number | "";
    skill_id?: number | "";
}

export type BUN_SQLITE_COBBLE_WORKSPACE_SKILLS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    workspace_id?: number | "";
    skill_id?: number | "";
}

export type BUN_SQLITE_COBBLE_KNOWLEDGEBASES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * What the settings page and the composer call it, e.g. "Product handbook"
     */
    name?: string;
    /** 
     * The one line a bot reads to know what it holds and when to search it
     */
    description?: string;
    /** 
     * 1 gives it to every bot, the coordinator included
     */
    all_bots?: 0 | 1 | "";
    enabled?: 0 | 1 | "";
    /** 
     * Who created it. Not a foreign key: it belongs to the install
     */
    user_id?: number | "";
}

export type BUN_SQLITE_COBBLE_KNOWLEDGEBASE_DOCUMENTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    knowledgebase_id?: number | "";
    name?: string;
    source?: "file" | "text" | "";
    /** 
     * The uploaded file's private `media` row (a file document). Not a foreign key
     */
    media_id?: number | "";
    /** 
     * The text of a text document, markdown
     */
    content?: string;
    mime_type?: string;
    /** 
     * Bytes
     */
    size?: number | "";
    chunk_count?: number | "";
    /** 
     * The model its vectors came from, null when it's searchable by words only. A change of the install's embedding model calls for a re-index
     */
    embedding_model?: string;
    /** 
     * Unix ms of its last ingest, null while it waits
     */
    ingested_at?: number | "";
    ingest_error?: string;
    /** 
     * Who added it. Not a foreign key
     */
    user_id?: number | "";
}

export type BUN_SQLITE_COBBLE_KNOWLEDGEBASE_CHUNKS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    document_id?: number | "";
    /** 
     * Copied from the document, so a search filters without a join
     */
    knowledgebase_id?: number | "";
    chunk_index?: number | "";
    text?: string;
    /** 
     * A rough count (characters / 4)
     */
    token_estimate?: number | "";
}

export type BUN_SQLITE_COBBLE_KNOWLEDGEBASE_VECTORS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Normalized, padded or cut to `AppData.EmbeddingDimensions`
     */
    embedding?: Float32Array<ArrayBuffer> | Buffer<ArrayBuffer> | null;
    chunk_id?: number | "";
    document_id?: number | "";
    knowledgebase_id?: number | "";
}

export type BUN_SQLITE_COBBLE_BOT_KNOWLEDGEBASES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    bot_id?: number | "";
    knowledgebase_id?: number | "";
}

export type BUN_SQLITE_COBBLE_WORKSPACE_KNOWLEDGEBASES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    workspace_id?: number | "";
    knowledgebase_id?: number | "";
}

export type BUN_SQLITE_COBBLE_LOGS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Log title used for searching and identification
     */
    title?: string;
    /** 
     * Log category used for filtering
     */
    category?: "auth" | "websocket" | "cron" | "hook" | "llm" | "system" | "error" | "";
    /** 
     * User who triggered the action, if any
     */
    user_id?: number | "";
    /** 
     * Plain text version of the log, full-text searchable
     */
    plain_text?: string;
    /** 
     * Markdown version of the log for formatted viewing
     */
    markdown?: string;
    /** 
     * HTML version of the log for frontend rendering
     */
    html?: string;
    /** 
     * Extra structured log data (ids, values, errors)
     */
    metadata?: string;
    /** 
     * Client IP address that triggered the action, if any
     */
    ip_address?: string;
}

export type BUN_SQLITE_COBBLE_USER_PRESENCE = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The user. One row each
     */
    user_id?: number | "";
    /** 
     * Unix timestamp of the last open socket or keepalive, for skipping push notifications while the app is open
     */
    last_seen_at?: number | "";
}

export type BUN_SQLITE_COBBLE_PUSH_SUBSCRIPTIONS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The user the device belongs to
     */
    user_id?: number | "";
    /** 
     * The push service URL the browser gave. Unique: one device, one row
     */
    endpoint?: string;
    /** 
     * The subscription's public key
     */
    p256dh?: string;
    /** 
     * The subscription's auth secret
     */
    auth?: string;
    /** 
     * What the device said it was, for the settings list
     */
    user_agent?: string;
    /** 
     * The browser's platform, for the settings list
     */
    platform?: string;
    /** 
     * Unix timestamp of the last notification sent to it
     */
    last_used_at?: number | "";
    /** 
     * Why the last send failed, if it did
     */
    last_error?: string;
}

export type BUN_SQLITE_COBBLE_ENVS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Variable name. One per key and scope (enforced in saveEnv: SQLite unique constraints treat NULL ids as distinct)
     */
    key?: string;
    /** 
     * Encrypted env value.
     */
    value?: string;
    /** 
     * Env description. Can be searched. Bots see it beside the key, never the value
     */
    description?: string;
    /** 
     * Where it applies: general, a workspace, a computer, a single bot, or one user's runs of one bot (user, set from the chat). A user's own beats the bot's, which beats the computer, which beats the workspace, which beats general
     */
    paradigm?: "general" | "workspace" | "computer" | "bot" | "user" | "";
    /** 
     * The workspace, for paradigm workspace
     */
    workspace_id?: number | "";
    /** 
     * The computer, for paradigm computer
     */
    computer_id?: number | "";
    /** 
     * The bot, for paradigm bot or user. Goes with the bot
     */
    bot_id?: number | "";
    /** 
     * The user, for paradigm user: only their runs of `bot_id` get it, and only they may reveal it. Goes with the user
     */
    user_id?: number | "";
    /** 
     * 1 hides the value once saved (only replaced, never shown) and redacts it from everything bots read
     */
    secret?: 0 | 1 | "";
    /** 
     * 1 puts it in the shell of every computer it applies to. App settings (EnvDict) never are
     */
    expose_to_computers?: 0 | 1 | "";
}

export type BUN_SQLITE_COBBLE_BOT_FILES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The bot that wrote or received it. Goes with the bot
     */
    bot_id?: number | "";
    /** 
     * Which directory it's in: a bot's own or a workspace's shared one
     */
    scope?: "bot" | "workspace" | "";
    /** 
     * The bot id (scope bot) or workspace id (scope workspace) owning the directory. Not a foreign key, so a row outlives a workspace but its files are cleaned up with it
     */
    owner_id?: number | "";
    /** 
     * The private `media` row holding the bytes. Not a foreign key: the catalog row can outlive it (a failed cleanup) and is then listed as missing
     */
    media_id?: number | "";
    /** 
     * Path inside the directory, forward slashes, e.g. reports/q3.md
     */
    path?: string;
    name?: string;
    /** 
     * The folder part of `path`, empty at the top
     */
    folder?: string;
    mime_type?: string;
    media_type?: "image" | "video" | "document" | "audio" | "";
    /** 
     * Bytes on disk
     */
    size?: number | "";
    /** 
     * What it is for: an upload, something the bot wrote, a generated image, video, audio or PDF
     */
    purpose?: "upload" | "writing" | "image" | "video" | "audio" | "pdf" | "artifact" | "";
    /** 
     * How it got here: the user attached it to a message, the bot wrote it, or a tool made it
     */
    source?: "chat-upload" | "bot-write" | "tool" | "";
}

export type BUN_SQLITE_COBBLE_TOKEN_USAGES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Whose work it was: the user whose conversation the call ran for
     */
    user_id?: number | "";
    /** 
     * The bot it was for, when it was for one
     */
    bot_id?: number | "";
    /** 
     * The workspace the call was in; null for a bot's own chat
     */
    workspace_id?: number | "";
    /** 
     * The conversation it was in
     */
    session_id?: number | "";
    /** 
     * The message it produced, so the thread can show what an answer cost. Null for calls that produce no message (naming a session, embedding a file)
     */
    message_id?: number | "";
    /** 
     * The queued job it ran for, when it ran for one
     */
    job_id?: number | "";
    /** 
     * What the model was used for: a chat turn, reading media, transcribing, speaking, making an image or a video, embedding
     */
    harness?: "text" | "vision" | "video_reading" | "summarize" | "transcription" | "speech" | "image" | "image_edit" | "video" | "video_edit" | "embedding" | "";
    /** 
     * The provider that served it. Not a foreign key: it stays readable after the provider is deleted
     */
    provider_id?: number | "";
    /** 
     * The provider's name as it was, so a deleted provider still reads
     */
    provider_name?: string;
    /** 
     * The catalog row of the model. Not a foreign key: a model the provider stops listing still counts
     */
    model_id?: number | "";
    /** 
     * The provider's model id, as it was called
     */
    model_slug?: string;
    /** 
     * Tokens sent: the prompt, the system instructions and the tool results
     */
    prompt_tokens?: number | "";
    /** 
     * Of the prompt tokens, how many the provider served from its prompt cache (billed lower), when it reports it
     */
    cached_tokens?: number | "";
    /** 
     * Tokens written back: the answer, its tool calls and its reasoning
     */
    completion_tokens?: number | "";
    /** 
     * The provider's price in USD, when it reports one
     */
    cost?: number | "";
    /** 
     * JSON (`HarnessCallSettings`): how the call was made. The generation settings sent (temperature, reasoning effort, max tokens, voice), where they came from, whether the model was picked or automatic, and the models that failed before it
     */
    settings?: string;
}

export type BUN_SQLITE_COBBLE_HARNESS_CALL_FAILURES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * Whose work it was: the user whose conversation the call ran for. Not a foreign key
     */
    user_id?: number | "";
    /** 
     * The bot it was for, when it was for one. Not a foreign key
     */
    bot_id?: number | "";
    /** 
     * The workspace the call was in; null for a bot's own chat. Not a foreign key
     */
    workspace_id?: number | "";
    /** 
     * The conversation it was in. Not a foreign key
     */
    session_id?: number | "";
    /** 
     * The message its job posted, filled when the job ends (completed or failed). Not a foreign key
     */
    message_id?: number | "";
    /** 
     * The queued job it ran for, when it ran for one. Not a foreign key
     */
    job_id?: number | "";
    /** 
     * What the model was used for
     */
    harness?: "text" | "vision" | "video_reading" | "summarize" | "transcription" | "speech" | "image" | "image_edit" | "video" | "video_edit" | "embedding" | "";
    /** 
     * The provider it was sent to
     */
    provider_id?: number | "";
    /** 
     * The provider's name as it was, so a deleted provider still reads
     */
    provider_name?: string;
    /** 
     * The catalog row of the model
     */
    model_id?: number | "";
    /** 
     * The provider's model id, as it was called
     */
    model_slug?: string;
    /** 
     * How the model was chosen: the setting's pick, one of its fallback models or an automatic pick
     */
    source?: "pinned" | "fallback" | "auto" | "";
    /** 
     * The provider's HTTP status, when there was one
     */
    status?: number | "";
    /** 
     * Why it failed: the provider's error as the harness read it, cut at `AppData.HarnessFailureErrorMaxChars`
     */
    error?: string;
    /** 
     * Unix ms the model (or its provider) could be tried again, when the failure benched it
     */
    rests_until?: number | "";
}

export type BUN_SQLITE_COBBLE_FILE_INGEST_QUEUE = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * The `knowledgebase_documents` row to (re)ingest
     */
    document_id?: number | "";
    /** 
     * The state of the job. (pending | processing | completed | failed)
     */
    status?: string;
    /** 
     * The number of times the job has been claimed.
     */
    attempts?: number | "";
    /** 
     * The time from which the job can be claimed. (Unix Timestamp)
     */
    available_at?: number | "";
    /** 
     * The time when the job was claimed. (Unix Timestamp)
     */
    locked_at?: number | "";
    /** 
     * The worker that claimed the job.
     */
    locked_by?: string;
    /** 
     * The error from the last failed attempt.
     */
    last_error?: string;
}

export type BUN_SQLITE_COBBLE_S3_BUCKETS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    /** 
     * What the user calls this entry in the list
     */
    title?: string;
    provider?: "aws" | "r2" | "custom" | "";
    /** 
     * The service's address, e.g. https://<account>.r2.cloudflarestorage.com; empty means Amazon S3 in its region
     */
    endpoint?: string;
    region?: string;
    /** 
     * The bucket's name, made from the install's name by default
     */
    bucket?: string;
    access_key_id?: string;
    /** 
     * Encrypted; never sent back to a client
     */
    secret_access_key?: string;
    /** 
     * The bucket backups and bots use when nothing else is picked; at most one
     */
    is_primary?: 0 | 1 | "";
    enabled?: 0 | 1 | "";
    /** 
     * Whether backups made here are also sent to this bucket (only the primary one is used)
     */
    backups_enabled?: 0 | 1 | "";
    /** 
     * How many backups of each kind stay in the bucket; 0 keeps all of them
     */
    backups_keep?: number | "";
    /** 
     * idle, copying (its content is being copied to the bucket named in move_to; nothing reads or writes it meanwhile) or failed
     */
    move_status?: "idle" | "copying" | "failed" | "";
    /** 
     * The new name while a rename is unfinished. The bucket named in bucket stays the live one, and is deleted only once everything is copied and checked
     */
    move_to?: string;
    move_error?: string;
    /** 
     * The super admin who added it (not a foreign key: users are kept)
     */
    created_by?: number | "";
}

export type BUN_SQLITE_COBBLE_S3_BUCKET_BOTS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    bot_id?: number | "";
    s3_bucket_id?: number | "";
}

export type BUN_SQLITE_COBBLE_S3_BUCKET_WORKSPACES = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    workspace_id?: number | "";
    s3_bucket_id?: number | "";
}

export type BUN_SQLITE_COBBLE_APP_SETTINGS = {
    /** 
     * The unique identifier of the record.
     */
    id?: number | "";
    /** 
     * The time when the record was created. (Unix Timestamp)
     */
    created_at?: number | "";
    /** 
     * The time when the record was updated. (Unix Timestamp)
     */
    updated_at?: number | "";
    key?: string;
    value?: string;
}

export type BUN_SQLITE_COBBLE_ALL_TYPEDEFS = BUN_SQLITE_COBBLE_USERS & BUN_SQLITE_COBBLE_USER_TYPES & BUN_SQLITE_COBBLE_SSO_LOGIN_CODES & BUN_SQLITE_COBBLE_USER_PASSWORDS & BUN_SQLITE_COBBLE_MEDIA & BUN_SQLITE_COBBLE_MEDIA_PARADIGMS & BUN_SQLITE_COBBLE_BOTS & BUN_SQLITE_COBBLE_BOT_ASKS & BUN_SQLITE_COBBLE_BOT_SESSIONS & BUN_SQLITE_COBBLE_BOT_MESSAGES & BUN_SQLITE_COBBLE_BOT_MESSAGE_REACTIONS & BUN_SQLITE_COBBLE_BOT_TASKS & BUN_SQLITE_COBBLE_BOT_TASK_STEPS & BUN_SQLITE_COBBLE_TASKS & BUN_SQLITE_COBBLE_TASK_MEDIA & BUN_SQLITE_COBBLE_TASK_NOTES & BUN_SQLITE_COBBLE_BOTS_QUEUE & BUN_SQLITE_COBBLE_BOTS_QUEUE_UPDATES & BUN_SQLITE_COBBLE_BOT_JOB_TRACES & BUN_SQLITE_COBBLE_HARNESS_CALL_CONTEXTS & BUN_SQLITE_COBBLE_HARNESS_CALL_CONTEXT_PARTS & BUN_SQLITE_COBBLE_CRON_JOBS & BUN_SQLITE_COBBLE_BOT_HOOKS & BUN_SQLITE_COBBLE_BOT_HOOK_EVENTS & BUN_SQLITE_COBBLE_HOOK_PROPOSALS & BUN_SQLITE_COBBLE_SECRET_REQUESTS & BUN_SQLITE_COBBLE_INSTALL_REQUESTS & BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS & BUN_SQLITE_COBBLE_BOT_PROCESSES & BUN_SQLITE_COBBLE_BOT_QUESTIONS & BUN_SQLITE_COBBLE_BOT_SUGGESTIONS & BUN_SQLITE_COBBLE_BOT_MEMORY_UPDATES & BUN_SQLITE_COBBLE_BOT_PLANS & BUN_SQLITE_COBBLE_BOT_GRAPHICS & BUN_SQLITE_COBBLE_WORKSPACES & BUN_SQLITE_COBBLE_WORKSPACE_BOTS & BUN_SQLITE_COBBLE_BOT_TYPES & BUN_SQLITE_COBBLE_WORKSPACE_USERS & BUN_SQLITE_COBBLE_WORKSPACE_USER_BOTS & BUN_SQLITE_COBBLE_BOT_USERS & BUN_SQLITE_COBBLE_BOT_USER_VISITS & BUN_SQLITE_COBBLE_WORKSPACE_USER_VISITS & BUN_SQLITE_COBBLE_WORKSPACE_USER_ROLES & BUN_SQLITE_COBBLE_BOT_USER_MEMORIES & BUN_SQLITE_COBBLE_BOT_USER_FACES & BUN_SQLITE_COBBLE_BOT_MESSAGE_MEDIA & BUN_SQLITE_COBBLE_CONTAINERS & BUN_SQLITE_COBBLE_COMPUTERS & BUN_SQLITE_COBBLE_BOT_COMPUTERS & BUN_SQLITE_COBBLE_WORKSPACE_COMPUTERS & BUN_SQLITE_COBBLE_SERVICES & BUN_SQLITE_COBBLE_CUSTOM_CONTAINERS & BUN_SQLITE_COBBLE_INFRA_PROPOSALS & BUN_SQLITE_COBBLE_HOST_DIRECTORIES & BUN_SQLITE_COBBLE_HOST_DIRECTORY_COMPUTERS & BUN_SQLITE_COBBLE_HOST_DIRECTORY_WORKSPACES & BUN_SQLITE_COBBLE_HOST_DIRECTORY_CHECKS & BUN_SQLITE_COBBLE_HOST_DIRECTORY_GRANTS & BUN_SQLITE_COBBLE_HARNESS_PROVIDERS & BUN_SQLITE_COBBLE_HARNESS_MODELS & BUN_SQLITE_COBBLE_HARNESS_SETTINGS & BUN_SQLITE_COBBLE_BOT_HARNESS_SETTINGS & BUN_SQLITE_COBBLE_WORKSPACE_HARNESS_SETTINGS & BUN_SQLITE_COBBLE_MCP_SERVERS & BUN_SQLITE_COBBLE_BROWSERS & BUN_SQLITE_COBBLE_BROWSER_ACCESS & BUN_SQLITE_COBBLE_CONNECTOR_CONNECTIONS & BUN_SQLITE_COBBLE_CONNECTORS & BUN_SQLITE_COBBLE_BOT_CONNECTORS & BUN_SQLITE_COBBLE_WORKSPACE_CONNECTORS & BUN_SQLITE_COBBLE_CONNECTOR_ROUTERS & BUN_SQLITE_COBBLE_CONNECTOR_ROUTER_APPS & BUN_SQLITE_COBBLE_BOT_CONNECTOR_ROUTERS & BUN_SQLITE_COBBLE_CONNECTOR_ROUTER_ACCOUNTS & BUN_SQLITE_COBBLE_WORKSPACE_CONNECTOR_ROUTERS & BUN_SQLITE_COBBLE_CONNECTOR_ACCOUNTS & BUN_SQLITE_COBBLE_CONNECTOR_ACCOUNT_WORKSPACES & BUN_SQLITE_COBBLE_CONNECTOR_ACCOUNT_BOTS & BUN_SQLITE_COBBLE_CONNECTOR_SESSIONS & BUN_SQLITE_COBBLE_CONNECTOR_REQUESTS & BUN_SQLITE_COBBLE_CUSTOM_TOOLS & BUN_SQLITE_COBBLE_SKILLS & BUN_SQLITE_COBBLE_EXTENSION_PROPOSALS & BUN_SQLITE_COBBLE_BOT_MCP_SERVERS & BUN_SQLITE_COBBLE_WORKSPACE_MCP_SERVERS & BUN_SQLITE_COBBLE_BOT_CUSTOM_TOOLS & BUN_SQLITE_COBBLE_WORKSPACE_CUSTOM_TOOLS & BUN_SQLITE_COBBLE_BOT_SKILLS & BUN_SQLITE_COBBLE_WORKSPACE_SKILLS & BUN_SQLITE_COBBLE_KNOWLEDGEBASES & BUN_SQLITE_COBBLE_KNOWLEDGEBASE_DOCUMENTS & BUN_SQLITE_COBBLE_KNOWLEDGEBASE_CHUNKS & BUN_SQLITE_COBBLE_KNOWLEDGEBASE_VECTORS & BUN_SQLITE_COBBLE_BOT_KNOWLEDGEBASES & BUN_SQLITE_COBBLE_WORKSPACE_KNOWLEDGEBASES & BUN_SQLITE_COBBLE_LOGS & BUN_SQLITE_COBBLE_USER_PRESENCE & BUN_SQLITE_COBBLE_PUSH_SUBSCRIPTIONS & BUN_SQLITE_COBBLE_ENVS & BUN_SQLITE_COBBLE_BOT_FILES & BUN_SQLITE_COBBLE_TOKEN_USAGES & BUN_SQLITE_COBBLE_HARNESS_CALL_FAILURES & BUN_SQLITE_COBBLE_FILE_INGEST_QUEUE & BUN_SQLITE_COBBLE_S3_BUCKETS & BUN_SQLITE_COBBLE_S3_BUCKET_BOTS & BUN_SQLITE_COBBLE_S3_BUCKET_WORKSPACES & BUN_SQLITE_COBBLE_APP_SETTINGS