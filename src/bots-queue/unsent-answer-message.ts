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

type Params = {
    /**
     * Why the run stopped: the note the loop returned with the answer it
     * didn't send.
     */
    note: string;
};

/**
 * The openings of the notes built per call (`replyCardFailedNote`,
 * `replyCardOnlyFailedNote`, `planStepReviewNote`, `unfinishedAnswerText`):
 * their tails name tools or steps, so they are told apart by how they start.
 */
const CardRefusedOpenings = ["The card was not put up", "send_reply went through and your message is kept"];
const PlanStepOpenings = ["This reply works step", "This reply finished step"];
const UnfinishedOpening = "The message stops ";

/**
 * The failure notice a run that never sent its answer leaves. The note the
 * loop returned picks the line, so a run that failed for its own mechanics
 * is never called a lie: "didn't hold up against the app's record" is only
 * for an answer the review actually checked and refused. Before, every
 * closing failure fell through to that line (jobs 680, 694, 700), and the
 * user read five failures as a bot caught out when none was.
 */
export default function unsentAnswerMessage({ note }: Params) {
    if (note === replyNoTextNote) {
        return `The reply ended without a message, so it wasn't sent.`;
    }

    if (note === closingNoTextNote) {
        return `The reply ended with a card and no message, so it wasn't sent.`;
    }

    if (note === replyDraftNote) {
        return `The reply ended as a draft instead of a sent message, so it wasn't sent.`;
    }

    if (note === closingToolGoneNote) {
        return `The run's last turn called a tool it no longer had, so its message wasn't sent.`;
    }

    if (note === replyClosingFailedNote) {
        return `The call that sends the message kept being refused, so the message wasn't sent.`;
    }

    if (note === replyClosingRequiredNote) {
        return `The reply put its card up but never sent the message with it, so it wasn't sent.`;
    }

    if (note === replyClosingMixedNote || note === closingMixedNote) {
        return `The reply kept doing other work in the turn meant to send its message, so it wasn't sent.`;
    }

    if (note === closingFailedNote || CardRefusedOpenings.some((opening) => note.startsWith(opening))) {
        return `The card under the message kept being refused, so the message wasn't sent.`;
    }

    if (PlanStepOpenings.some((opening) => note.startsWith(opening))) {
        return `The reply didn't end its plan step the way the plan needs, so it wasn't sent.`;
    }

    if (note.startsWith(UnfinishedOpening)) {
        return `The message stopped part-way through (an unclosed table, list or code block), so it wasn't sent.`;
    }

    return `The answer didn't hold up against the app's record, so it wasn't sent.`;
}
