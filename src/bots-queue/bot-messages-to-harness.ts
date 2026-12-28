import isCrewMessage from "@/src/utils/is-crew-message";
import { BotMessageReactions } from "@/src/dict/bot-dict";
import { BotStoppedMessage } from "@/src/dict/bot-queue-dict";
import describeToolUses from "@/src/harness/text/describe-tool-uses";
import type { HarnessContentPart, HarnessMessage, HarnessToolUse } from "@/src/harness/types";
import type { BotMessageReaction, BotMessageWithAttachments } from "@/src/types";
import describeMessageRefs, { messageMediaNames, type MessageRefNames } from "@/src/utils/describe-message-refs";
import { AppRecordPrefix } from "@/src/utils/strip-app-records";
import stripCardRefs from "@/src/utils/strip-card-refs";
import describeAttachment from "./describe-attachment";
import crewMessageBlock from "@/src/utils/crew-message-block";

type Params = {
    messages: Pick<
        BotMessageWithAttachments,
        | "id"
        | "author"
        | "text"
        | "attachments"
        | "reply_to"
        | "tool_log"
        | "task_ids"
        | "reactions"
        | "from_ask_id"
        | "from_install_request_id"
        | "from_coordinator_request_id"
        | "from_process_id"
        | "failed_job_id"
    >[];
    /**
     * Loaded files by message id (`loadAttachmentParts`). Files of other
     * messages are only named.
     */
    parts?: Map<number, HarnessContentPart[]>;
    /**
     * Names of the bots and workspaces the user's messages mention
     * (`grabMessageRefNames`), told to the bot after each one.
     */
    refs?: MessageRefNames;
};

type Turn = { role: "user" | "assistant"; parts: HarnessContentPart[] };

/**
 * A bot's conversation (oldest first) as model turns: the user's messages
 * (with their files) as user turns, the bot's as its own. Back-to-back
 * messages from the same side are joined, since some providers reject
 * repeated roles. Leading bot messages are dropped so the conversation
 * starts with the user. A turn that is only text stays a string. A bot
 * message whose run was recorded (`tool_log`) is followed by the app's
 * record of the tools it called, so the bot can tell what its past
 * messages actually did from what they say, and of how the user reacted
 * to it, their feedback on it. A crew request's outcome brought
 * back to the bot, or the coordinator's answer to its install request
 * (`isCrewMessage`), is a user turn fenced as what the
 * coordinator passed on (`crewMessageBlock`), never the user's words.
 * The app's failure notices (`failed_job_id`) are left out: they are the
 * app's record of a run that never answered, not the bot's words.
 */
export default function botMessagesToHarness({ messages, parts, refs }: Params): HarnessMessage[] {
    const turns: Turn[] = [];

    for (const message of messages) {
        if (message.failed_job_id) continue;
        if (isAppStoppedNotice({ message })) continue;

        const role = message.author == "user" ? "user" : "assistant";
        const content = messageParts({ message, role, parts, refs });

        if (!content.length) continue;
        if (!turns.length && role == "assistant") continue;

        const last = turns[turns.length - 1];

        if (last?.role == role) {
            last.parts.push(...content);
        } else {
            turns.push({ role, parts: content });
        }
    }

    return turns.map(({ role, parts }) => {
        const merged = mergeText({ parts });

        if (role == "assistant" || merged.every((part) => part.type == "text")) {
            return {
                role,
                content: merged.map((part) => (part.type == "text" ? part.text : "")).join("\n\n"),
            };
        }

        return { role, content: merged };
    });
}

function messageParts({
    message,
    role,
    parts,
    refs,
}: {
    message: Params["messages"][number];
    role: Turn["role"];
    parts?: Params["parts"];
    refs?: Params["refs"];
}): HarnessContentPart[] {
    if (role == "user" && isCrewMessage({ message })) {
        const relayed = message.text?.trim() || "";

        return relayed ? [{ type: "text", text: crewMessageBlock({ from: message.from_process_id ? "a background process you started" : "the coordinator", text: relayed }) }] : [];
    }

    const own = message.text?.trim() || "";
    /**
     * The refs of the app's own cards (`[question:]`, `[suggestion:]`,
     * `[plan:]`) are added to a stored message after the model wrote it, so
     * replaying them as the bot's own words is what taught it to write
     * `[question:24]` itself (session 146, job 785). They come out of the
     * bot's history here; the message the user reads keeps them.
     */
    const said = role == "assistant" && own ? stripCardRefs({ text: own }) : own;
    /**
     * A `[media:]` pill resolves only against this message's own files, so
     * a forged or carried-over id stays unnamed; bots and workspaces come
     * from the shared `refs` (`grabMessageRefNames`).
     */
    const media_names = messageMediaNames({ attachments: message.attachments });
    const mentions =
        role == "user" && (refs || media_names.size) && own
            ? describeMessageRefs({
                  text: own,
                  names: {
                      bots: refs?.bots || new Map(),
                      workspaces: refs?.workspaces || new Map(),
                      media: media_names,
                  },
              })
            : "";
    const text = replyContext({ message, text: mentions ? `${said}\n\n${mentions}` : said });
    const content: HarnessContentPart[] = text ? [{ type: "text", text }] : [];

    if (role == "assistant") {
        const record = text
            ? appRecord({ tool_log: message.tool_log, task_ids: message.task_ids, reactions: message.reactions })
            : "";

        return record ? [...content, { type: "text", text: record }] : content;
    }

    if (!message.attachments?.length) return content;

    const loaded = parts?.get(Number(message.id));

    if (loaded?.length) return [...content, ...loaded];

    return [
        ...content,
        {
            type: "text",
            text: `[Attached earlier: ${message.attachments
                .map((file, index) =>
                    describeAttachment({
                        name: file.name,
                        id: file.id,
                        items: message.attachments,
                        index,
                        media_type: file.media_type,
                    }),
                )
                .join(", ")}]`,
        },
    ];
}

/**
 * The app's line after a bot message naming the tools its run called and
 * the user's own reactions to it, or nothing when there's neither.
 */
function appRecord({
    tool_log,
    task_ids,
    reactions,
}: {
    tool_log?: string | null;
    task_ids?: string | null;
    reactions?: BotMessageReaction[];
}) {
    const facts = [toolsRecord({ tool_log }), tasksRecord({ task_ids }), reactionsRecord({ reactions })].filter(Boolean);

    return facts.length ? `${AppRecordPrefix} ${facts.join(" ")}]` : "";
}

/**
 * The tracker tasks a run reported touching (`bot_messages.task_ids`), by
 * id: without them a message that says "delete_task" leaves the bot unable
 * to tell which task it deleted, and one described #16 as still there six
 * messages after deleting it. A task that has since gone keeps its id here.
 */
function tasksRecord({ task_ids }: { task_ids?: string | null }) {
    if (!task_ids) return "";

    let ids: unknown;

    try {
        ids = JSON.parse(task_ids);
    } catch {
        return "";
    }

    if (!Array.isArray(ids)) return "";

    const named = ids.map(Number).filter((id) => Number.isInteger(id) && id > 0);

    return named.length ? `The tasks it dealt with: ${named.map((id) => `#${id}`).join(", ")}.` : "";
}

/**
 * The tools a recorded run called, or nothing when it wasn't recorded.
 */
function toolsRecord({ tool_log }: { tool_log?: string | null }) {
    if (!tool_log) return "";

    let uses: HarnessToolUse[];

    try {
        uses = JSON.parse(tool_log);
    } catch {
        return "";
    }

    if (!Array.isArray(uses)) return "";

    const called = uses.length ? describeToolUses({ uses }) : "no tools";

    return `this message's run called ${called}.`;
}

/**
 * The reactions the user gave a message, named, or nothing. A bot's own
 * reactions aren't the user's feedback.
 */
function reactionsRecord({ reactions }: { reactions?: BotMessageReaction[] }) {
    const named = (reactions || [])
        .filter((reaction) => reaction.mine)
        .map((reaction) => {
            const title = BotMessageReactions.find((known) => known.value == reaction.emoji)?.title;

            return title ? `${reaction.emoji} (${title.toLowerCase()})` : reaction.emoji;
        });

    return named.length ? `The user reacted to it with ${named.join(", ")}.` : "";
}

/**
 * Names the message a user turn answers, so the bot reads the reply in
 * context even when the quoted message is further back. A reply with
 * only files still gets the quote.
 */
function replyContext({
    message,
    text,
}: {
    message: Params["messages"][number];
    text: string;
}) {
    if (message.author != "user" || !message.reply_to) return text;

    const quote = message.reply_to.text.trim().slice(0, 500) || "(a file)";

    return `[Replying to ${message.reply_to.author == "user" ? "the user's own earlier message" : "your earlier message"}: "${quote}"]${text ? `\n\n${text}` : ""}`;
}

/**
 * The app's fallback line when a stopped run had nothing of its own to
 * report (`stopBotJobs`): like a failure notice, it is the app's record
 * rather than the model's words, so replaying it as an assistant turn
 * would both invent a reply and leave retries ending on a model turn.
 */
function isAppStoppedNotice({
    message,
}: {
    message: Pick<Params["messages"][number], "author" | "text" | "tool_log" | "task_ids">;
}) {
    return (
        message.author == "bot" &&
        !message.tool_log &&
        !message.task_ids &&
        (message.text?.trim() || "") == BotStoppedMessage
    );
}

/**
 * Joins neighbouring text parts with a blank line.
 */
function mergeText({ parts }: { parts: HarnessContentPart[] }) {
    const merged: HarnessContentPart[] = [];

    for (const part of parts) {
        const last = merged[merged.length - 1];

        if (part.type == "text" && last?.type == "text") {
            merged[merged.length - 1] = { type: "text", text: `${last.text}\n\n${part.text}` };
        } else {
            merged.push(part);
        }
    }

    return merged;
}
