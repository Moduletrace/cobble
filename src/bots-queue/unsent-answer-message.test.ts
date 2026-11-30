import { describe, expect, test } from "bun:test";
import {
    closingNoTextNote,
    closingToolGoneNote,
    replyCardFailedNote,
    replyCardOnlyFailedNote,
    replyClosingFailedNote,
    replyClosingMixedNote,
    replyClosingRequiredNote,
    replyDraftNote,
    replyNoTextNote,
} from "@/src/data/harness-prompts";
import planStepReviewNote from "./plan-step-review";
import unsentAnswerMessage from "./unsent-answer-message";

/**
 * The notice a failed run leaves, kept to what actually happened: an empty
 * send_reply used to read as an answer the app caught lying.
 */
describe("unsentAnswerMessage", () => {
    test("an empty send_reply says the reply had no message", () => {
        expect(unsentAnswerMessage({ note: replyNoTextNote })).toBe(`The reply ended without a message, so it wasn't sent.`);
    });

    test("a card with no message says so", () => {
        expect(unsentAnswerMessage({ note: closingNoTextNote })).toBe(
            `The reply ended with a card and no message, so it wasn't sent.`,
        );
    });

    test("a draft says the reply was never sent as a message", () => {
        expect(unsentAnswerMessage({ note: replyDraftNote })).toBe(
            `The reply ended as a draft instead of a sent message, so it wasn't sent.`,
        );
    });

    test("a last turn that called a tool it no longer had says so", () => {
        expect(unsentAnswerMessage({ note: closingToolGoneNote })).toBe(
            `The run's last turn called a tool it no longer had, so its message wasn't sent.`,
        );
    });

    test("closing failures name the call that failed, never the review (jobs 680, 694, 700)", () => {
        expect(unsentAnswerMessage({ note: replyClosingFailedNote })).toContain("call that sends the message");
        expect(unsentAnswerMessage({ note: replyClosingRequiredNote })).toContain("never sent the message");
        expect(unsentAnswerMessage({ note: replyClosingMixedNote })).toContain("other work");
        expect(unsentAnswerMessage({ note: replyCardOnlyFailedNote({ tools: ["ask_user"] }) })).toContain("card");
        expect(unsentAnswerMessage({ note: replyCardFailedNote({ tools: ["suggest_next_steps"] }) })).toContain("card");

        for (const note of [replyClosingFailedNote, replyClosingRequiredNote, replyCardOnlyFailedNote({ tools: ["ask_user"] })]) {
            expect(unsentAnswerMessage({ note })).not.toContain("app's record");
        }
    });

    test("a plan step that ended wrong says so", () => {
        const note = planStepReviewNote({
            plan: { id: 2, title: "Finish", current_step: 0, total_steps: 3 },
            on_step: true,
            tool_uses: [],
        });

        expect(unsentAnswerMessage({ note: note! })).toContain("plan step");
    });

    test("a check against the record keeps saying so", () => {
        expect(unsentAnswerMessage({ note: "It names task #16, and no such task exists." })).toBe(
            `The answer didn't hold up against the app's record, so it wasn't sent.`,
        );
    });
});