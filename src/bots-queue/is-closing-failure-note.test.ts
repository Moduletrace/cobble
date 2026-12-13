import { expect, test } from "bun:test";
import { closingToolGoneNote, replyDraftNote, replyNoTextNote } from "@/src/data/harness-prompts";
import isClosingFailureNote from "./is-closing-failure-note";

test("closing mechanics are retryable", () => {
    for (const note of [replyDraftNote, replyNoTextNote, closingToolGoneNote]) {
        expect(isClosingFailureNote({ note })).toBe(true);
    }

    expect(isClosingFailureNote({ note: "The message stops inside a table." })).toBe(true);
    expect(isClosingFailureNote({ note: "The card was not put up: ..." })).toBe(true);
});

test("a review refusal is not", () => {
    expect(isClosingFailureNote({ note: "Your answer names [file:12], which doesn't exist." })).toBe(false);
});
