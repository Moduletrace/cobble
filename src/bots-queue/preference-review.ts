import type { BotMessageWithAttachments } from "@/src/types";
import isCrewMessage from "@/src/utils/is-crew-message";

type Message = Pick<BotMessageWithAttachments,
    "id" | "author" | "text" | "from_ask_id" | "from_install_request_id" | "from_coordinator_request_id" | "from_process_id"
>;

// A cue to check the user's intent, never permission to copy a message into memory.
const PreferenceCue = /(?:\b(?:always|from now on|in future|going forward|remember to)\b,?|\bwhenever\b[^.!?\n]{1,160},)\s+(?:please\s+)?(?:add|include|use|give|send|show|keep|write|avoid|leave|make|put|ask|call|do|don't|never)\b/i;
const ClaimsSave = /\b(?:noted|i['’]ll remember|i(?:['’]ve| have)? (?:saved|recorded|stored) (?:that|this|your preference|your rule))\b/i;

export default function preferenceReview() {
    let pending = false;
    let reminded = false;

    return {
        read(messages: Message[], after_id: number | string = 0) {
            if (messages.some((message) =>
                message.author == "user" && Number(message.id) > Number(after_id) &&
                !isCrewMessage({ message }) && PreferenceCue.test(message.text || "")
            )) {
                pending = true;
                reminded = false;
            }
        },
        onUserMemorySaved() {
            pending = false;
        },
        review(text: string) {
            if (!pending || (reminded && !ClaimsSave.test(text))) return null;

            reminded = true;
            return `Check the user's latest correction for a standing preference. You haven't saved one in their memory this run. If it is a new preference, call update_memory with scope "user" now, preserving existing memory. If already present, say it was already there. If saving failed, report that. Don't say "noted" or claim a save without verification. If this isn't a preference, answer normally. Keep any question card already created.`;
        },
    };
}
