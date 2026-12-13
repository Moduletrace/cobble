import { expect, test } from "bun:test";
import claimsWorkUnderWay from "@/src/utils/claims-work-under-way";
import { ClosingRetryNote, replyDraftNote, replyDraftRepeatNote } from "./harness-prompts";

/**
 * Fault and retry notes must never contain the phrase they ask the model to
 * avoid: a note quoted back into an answer would fault the answer itself.
 */
test("the draft and retry notes claim no work under way", () => {
    const notes = [
        replyDraftRepeatNote,
        ClosingRetryNote({ reason: "The reply ended as a draft instead of a sent message, so it wasn't sent.", note: replyDraftNote, attempt: 1 }),
    ];

    for (const text of notes) {
        expect(claimsWorkUnderWay({ text })).toBe(false);
    }
});

test("the retry note says what failed and how to send", () => {
    const text = ClosingRetryNote({ reason: "The reply ended as a draft.", note: replyDraftNote, attempt: 2 });

    expect(text).toContain("Attempt 2");
    expect(text).toContain("The reply ended as a draft.");
    expect(text).toContain("send_reply");
});
