import isCrewMessage from "@/src/utils/is-crew-message";
import type { MemoryReviewMessage } from "./types";

/**
 * Whether a message is the user's own word, the only thing a memory review
 * takes as evidence: not another bot's message stored on the user's side,
 * and not one sent in Plan mode, which promises that nothing is written.
 */
export default function isUserWord({ message }: { message: MemoryReviewMessage }) {
    return message.author == "user" && !message.plan_mode && !isCrewMessage({ message });
}
