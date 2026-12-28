import { MemoryReviewData } from "@/src/data/memory-review-data";
import isUserWord from "./is-user-word";
import type { MemoryReviewMessage, ReviewedMemories } from "./types";

/**
 * How `botQuestionAnswersText` opens: the options in it are the bot's words.
 */
const CardAnswer = /^My answers \(questions #\d+\):/;

type Params = {
    messages: MemoryReviewMessage[];
    memories: ReviewedMemories;
};

/**
 * What the review turn reads: the memories as they stand, then the
 * conversation, each message marked with whose word it is.
 */
export default function memoryReviewTranscript({ messages, memories }: Params) {
    const last = messages[messages.length - 1];
    const date = last?.created_at ? new Date(Number(last.created_at)).toISOString().slice(0, 10) : null;

    return [
        `# Core memory, for every user and every workspace${memories.can_write_core ? "" : " (read only: never use scope core here)"}\n${memories.core.trim() || "(empty)"}`,
        `# Memory about the user\n${memories.user.trim() || "(empty)"}`,
        memories.workspace === null ? null : `# The assistant's own memory for this workspace\n${memories.workspace.trim() || "(empty)"}`,
        `# Conversation${date ? ` (${date})` : ""}\n${messages.map((message) => messageLine({ message })).join("\n\n")}`,
    ]
        .filter(Boolean)
        .join("\n\n");
}

function messageLine({ message }: { message: MemoryReviewMessage }) {
    const is_user = isUserWord({ message });
    const max = is_user ? MemoryReviewData.UserMessageChars : MemoryReviewData.BotMessageChars;
    const whole = message.text?.trim() || "(files only)";
    const text = whole.length > max ? `${whole.slice(0, max)}... (cut)` : whole;
    const speaker = is_user
        ? CardAnswer.test(whole)
            ? "User's card answer"
            : "User"
        : message.author == "user" || message.carried_from_session_id
          ? "Context"
          : "Assistant";

    return `${speaker}: ${text}`;
}
