import {
    closingFailedNote,
    closingMixedNote,
    closingNoTextNote,
    closingToolGoneNote,
    replyClosingFailedNote,
    replyClosingMixedNote,
    replyClosingRequiredNote,
    replyDraftNote,
    replyNoTextNote,
} from "@/src/data/harness-prompts";
import { CardRefusedOpenings, PlanStepOpenings, UnfinishedOpening } from "./unsent-answer-openings";

type Params = {
    /**
     * The note the loop returned with the answer it didn't send.
     */
    note: string;
};

const ClosingNotes = [
    replyNoTextNote,
    closingNoTextNote,
    replyDraftNote,
    closingToolGoneNote,
    replyClosingFailedNote,
    replyClosingRequiredNote,
    replyClosingMixedNote,
    closingMixedNote,
    closingFailedNote,
];

/**
 * Whether a run's answer went unsent for the mechanics of closing it (no
 * `send_reply`, a card refused, a mixed turn, a message cut off) rather than
 * because the review refused what it said. Those are a model fumbling the
 * protocol, which a fresh attempt told why usually gets right, so a reply
 * that fails this way is retried by the queue. A review refusal is not: the
 * model already had its rewrites, and the danger is the claim itself.
 */
export default function isClosingFailureNote({ note }: Params) {
    if (ClosingNotes.includes(note)) return true;

    return [...CardRefusedOpenings, ...PlanStepOpenings, UnfinishedOpening].some((opening) => note.startsWith(opening));
}
