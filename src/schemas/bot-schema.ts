import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import {
    BotMessageReactions,
    BotStoneShapes,
    type BotMessageReactionEmoji,
    type BotStoneShape,
} from "@/src/dict/bot-dict";

/**
 * The workspace a conversation is in; left out (or null) for a bot's own
 * chat.
 */
const WorkspaceIdField = z.coerce.number().int().positive().nullish();

export const SaveSystemPromptAppendRequestSchema = z.object({
    text: z
        .string()
        .trim()
        .max(
            AppData.PromptMaxLength,
            `Keep it under ${AppData.PromptMaxLength} characters`,
        )
        .default(""),
});

/**
 * How many messages a session takes before the next one starts (Settings >
 * General). Zero puts the code's default back.
 */
export const SaveSessionLengthRequestSchema = z.object({
    max_messages: z.coerce.number().int().min(0).max(AppData.BotSessionMaxMessagesMax),
});

/**
 * The longest chat message a user may send (Settings > General). Zero puts
 * the code's default back.
 */
export const SaveMessageLengthRequestSchema = z.object({
    max_chars: z.coerce.number().int().min(0).max(AppData.BotMessageMaxCharsMax),
});

/**
 * The biggest file one chat message (or task) may carry, in MB (Settings >
 * General). Zero puts the code's default back.
 */
export const SaveAttachmentSizeRequestSchema = z.object({
    max_mb: z.coerce.number().int().min(0).max(AppData.BotAttachmentMaxMbMax),
});

export const SendBotMessageRequestSchema = z.object({
    bot_id: z.coerce.number().int().positive("Pick a bot to message"),
    workspace_id: WorkspaceIdField,
    /**
     * Held to the install's own limit by the route (`grabBotMessageMaxChars`);
     * this is only the ceiling any saved limit may allow.
     */
    text: z
        .string()
        .trim()
        .max(
            AppData.BotMessageMaxCharsMax,
            `Keep messages under ${AppData.BotMessageMaxCharsMax.toLocaleString("en")} characters`,
        )
        .default(""),
    media_ids: z
        .array(z.coerce.number().int().positive())
        .max(AppData.BotAttachmentMaxFiles, `Attach up to ${AppData.BotAttachmentMaxFiles} files`)
        .default([]),
    /**
     * The message this one replies to, quoted above it.
     */
    reply_to_message_id: z.coerce.number().int().positive().nullish(),
    /**
     * The session the thread shows (`?session_id=`), when it isn't the
     * conversation's active one: the message lands there, reopening it
     * first, so a routine's or a hook's thread is chatted in as shown
     * rather than in whichever session was active.
     */
    session_id: z.coerce.number().int().positive().nullish(),
    /**
     * The composer's own id for this send, so a send whose answer never
     * arrived is recognised as the message already stored instead of
     * being posted a second time.
     */
    client_id: z.string().trim().max(64).optional(),
    /**
     * The build the page was loaded from (`cobble-build`). A send from a
     * page older than the running build is refused, so it reloads into the
     * new one instead of writing from code the server no longer serves.
     */
    build_id: z.string().trim().max(64).nullish(),
    /**
     * Plan mode: the reply plans and inspects, and changes nothing. For a
     * user who clicked Plan in the composer or pressed Tab, the run's write
     * tools are gated (`PlanModeToolNames`).
     */
    plan_mode: z.boolean().optional(),
}).refine((body) => body.text || body.media_ids.length, "Write a message or attach a file first");

export type SendBotMessageRequest = z.infer<typeof SendBotMessageRequestSchema>;

/**
 * Toggling one of the fixed reactions on a message.
 */
export const ReactToBotMessageRequestSchema = z.object({
    message_id: z.coerce.number().int().positive("Pick a message"),
    emoji: z.enum(
        BotMessageReactions.map((reaction) => reaction.value) as [
            BotMessageReactionEmoji,
            ...BotMessageReactionEmoji[],
        ],
    ),
});

export type ReactToBotMessageRequest = z.infer<typeof ReactToBotMessageRequestSchema>;

/**
 * Retrying a failed reply: the failure notice's message id. Everything
 * else (the bot, the session, the message to answer) is read from it.
 */
export const RetryReplyRequestSchema = z.object({
    message_id: z.coerce.number().int().positive("Pick a message"),
});

export type RetryReplyRequest = z.infer<typeof RetryReplyRequestSchema>;

export const BotIdRequestSchema = z.object({
    bot_id: z.coerce.number().int().positive("Pick a bot"),
});

export type BotIdRequest = z.infer<typeof BotIdRequestSchema>;

export const SetBotComputerRequestSchema = z.object({
    bot_id: z.coerce.number().int().positive("Pick a bot"),
    computer_id: z.coerce.number().int().positive("Pick a computer"),
    /**
     * In a workspace this switches the workspace's default computer.
     */
    workspace_id: WorkspaceIdField,
});

export type SetBotComputerRequest = z.infer<typeof SetBotComputerRequestSchema>;

/**
 * Giving a bot direct access to a computer, or taking it away.
 */
export const BotComputerRequestSchema = z.object({
    bot_id: z.coerce.number().int().positive("Pick a bot"),
    computer_id: z.coerce.number().int().positive("Pick a computer"),
});

export type BotComputerRequest = z.infer<typeof BotComputerRequestSchema>;

export const BotSessionIdRequestSchema = z.object({
    session_id: z.coerce.number().int().positive("Pick a session"),
});

export type BotSessionIdRequest = z.infer<typeof BotSessionIdRequestSchema>;

/**
 * A page of a session's messages before `before_id`, or (left out) its
 * latest: the previous session opened above a thread.
 */
export const OlderBotMessagesRequestSchema = BotSessionIdRequestSchema.extend({
    before_id: z.coerce.number().int().positive("Pick a message").nullish(),
});

export type OlderBotMessagesRequest = z.infer<typeof OlderBotMessagesRequestSchema>;

export const BotConversationRequestSchema = z.object({
    bot_id: z.coerce.number().int().positive("Pick a bot"),
    workspace_id: WorkspaceIdField,
});

export type BotConversationRequest = z.infer<typeof BotConversationRequestSchema>;

/**
 * "Copy chat": the active session, and with `debug` every run's debug logs
 * under the message it answered.
 */
export const ConversationExportRequestSchema = BotConversationRequestSchema.extend({
    debug: z.boolean().optional(),
});

export type ConversationExportRequest = z.infer<typeof ConversationExportRequestSchema>;

/**
 * A conversation's history: its active session, or the one the page's
 * `?session_id=` names.
 */
export const ConversationHistoryRequestSchema = BotConversationRequestSchema.extend({
    session_id: z.coerce.number().int().positive().nullish(),
});

export type ConversationHistoryRequest = z.infer<typeof ConversationHistoryRequestSchema>;

/**
 * The crew a page lists, read again after the window regains focus.
 */
export const LiveCrewRequestSchema = z.object({
    workspace_id: WorkspaceIdField,
});

export type LiveCrewRequest = z.infer<typeof LiveCrewRequestSchema>;

export const ListBotSessionsRequestSchema = BotConversationRequestSchema.extend({
    query: z.string().trim().max(200).optional(),
    page: z.coerce.number().int().positive().optional(),
    /**
     * A handful for the rail's sub-list; the modal leaves it out for a page.
     */
    limit: z.coerce.number().int().positive().max(AppData.BotSessionsPageSize).optional(),
    /**
     * Leave out a silent hook's thread: the rail lists only sessions the
     * user follows. The sessions modal lists them all.
     */
    attended_only: z.boolean().optional(),
});

export type ListBotSessionsRequest = z.infer<typeof ListBotSessionsRequestSchema>;

export const CreateBotRequestSchema = z.object({
    name: z.string().trim().min(1, "Give the bot a name").max(40, "Keep the name under 40 characters"),
    role: z.string().trim().max(120, "Keep the role to one line").default(""),
    /**
     * Its identity colour, `#rrggbb`.
     */
    color: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^#[0-9a-f]{6}$/, "Pick a colour like #7c5cd6"),
    /**
     * Which flat-cut stone it's drawn on.
     */
    stone: z.enum(BotStoneShapes.map((s) => s.value) as [BotStoneShape, ...BotStoneShape[]]),
    system_prompt: z
        .string()
        .trim()
        .min(1, "Tell the bot what it does")
        .max(AppData.PromptMaxLength),
    /**
     * Also put it in this workspace.
     */
    workspace_id: WorkspaceIdField,
});

export type CreateBotRequest = z.infer<typeof CreateBotRequestSchema>;

/**
 * The coordinator keeps its name and has no hue: only its instructions
 * change.
 */
export const UpdateBotRequestSchema = CreateBotRequestSchema.omit({ workspace_id: true }).extend({
    bot_id: z.coerce.number().int().positive("Pick a bot"),
});

export type UpdateBotRequest = z.infer<typeof UpdateBotRequestSchema>;

/**
 * The bot's core memory, edited from its panel: the whole new text.
 */
export const UpdateBotMemoryRequestSchema = z.object({
    bot_id: z.coerce.number().int().positive("Pick a bot"),
    memory: z
        .string()
        .trim()
        .max(AppData.PromptMaxLength, `Keep memory under ${AppData.PromptMaxLength} characters`),
});

export type UpdateBotMemoryRequest = z.infer<typeof UpdateBotMemoryRequestSchema>;

export const UploadBotAttachmentRequestSchema = z.object({
    /**
     * The file as a base64 data URL.
     */
    data_url: z.string().startsWith("data:", "Send the file as a data URL"),
    name: z.string().trim().min(1, "The file needs a name").max(255),
});

export type UploadBotAttachmentRequest = z.infer<typeof UploadBotAttachmentRequestSchema>;

export const TranscribeVoiceRequestSchema = z.object({
    bot_id: z.coerce.number().int().positive("Pick a bot"),
    workspace_id: WorkspaceIdField,
    /**
     * The recording as a base64 data URL.
     */
    data_url: z.string().startsWith("data:audio/", "Send the recording as an audio data URL"),
});

export type TranscribeVoiceRequest = z.infer<typeof TranscribeVoiceRequestSchema>;

export const SpeakBotMessageRequestSchema = z.object({
    message_id: z.coerce.number().int().positive("Pick a message"),
});

export type SpeakBotMessageRequest = z.infer<typeof SpeakBotMessageRequestSchema>;

export const MessageDetailsRequestSchema = z.object({
    message_id: z.coerce.number().int().positive("Pick a message"),
    /**
     * `1` lists every call and failure the message took, for its copied
     * report, instead of the modal's first `MessageDetailsMaxCalls`.
     */
    full: z
        .union([z.literal("1"), z.literal("true"), z.literal("0"), z.literal("false"), z.boolean()])
        .optional()
        .transform((value) => value === "1" || value === "true" || value === true),
});

export type MessageDetailsRequest = z.infer<typeof MessageDetailsRequestSchema>;

/**
 * How long ended crew requests are kept and how many one place keeps
 * (Settings > General). Zero puts the code's default back.
 */
export const SaveAskRetentionRequestSchema = z.object({
    keep_days: z.coerce.number().int().min(0).max(AppData.AskKeepDaysMax),
    max_per_place: z.coerce.number().int().min(0).max(AppData.AskMaxPerPlaceMax),
});

/**
 * One of the user's background processes (`bot_processes`).
 */
export const BotProcessIdRequestSchema = z.object({
    process_id: z.coerce.number().int().positive("Pick a process"),
});

/**
 * The background processes of a bot, wherever it started them.
 */
export const BotProcessesRequestSchema = z.object({
    bot_id: z.coerce.number().int().positive("Pick a bot"),
});
