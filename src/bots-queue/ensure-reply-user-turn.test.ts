import { describe, expect, test } from "bun:test";
import type { HarnessMessage } from "@/src/harness/types";
import ensureReplyUserTurn from "./ensure-reply-user-turn";

describe("ensureReplyUserTurn", () => {
    test("keeps transcripts that already end with a user turn unchanged", () => {
        const turns: HarnessMessage[] = [{ role: "user", content: "Hello" }];

        expect(ensureReplyUserTurn({ turns, is_retry: true })).toEqual(turns);
    });

    test("appends a retry user turn when a rerun transcript ends with an assistant turn", () => {
        const turns: HarnessMessage[] = [
            { role: "user", content: "Hello" },
            { role: "assistant", content: "Hi there!" },
        ];

        const next = ensureReplyUserTurn({ turns, is_retry: true });

        expect(next).toEqual([
            { role: "user", content: "Hello" },
            { role: "assistant", content: "Hi there!" },
            { role: "user", content: "Please answer again." },
        ]);
        expect(turns).toHaveLength(2);
    });

    test("appends a plan continuation turn when running a plan step after a bot turn", () => {
        const turns: HarnessMessage[] = [
            { role: "user", content: "Start the plan" },
            { role: "assistant", content: "Plan ready." },
        ];

        expect(ensureReplyUserTurn({ turns, on_plan_step: true })).toEqual([
            { role: "user", content: "Start the plan" },
            { role: "assistant", content: "Plan ready." },
            { role: "user", content: "Continue with the active plan's current step." },
        ]);
    });

    test("appends an unanswered-message turn when a reply landed after a user message", () => {
        const turns: HarnessMessage[] = [
            { role: "user", content: "First\n\nSecond" },
            { role: "assistant", content: "Answer to first" },
        ];

        expect(ensureReplyUserTurn({ turns })).toEqual([
            { role: "user", content: "First\n\nSecond" },
            { role: "assistant", content: "Answer to first" },
            { role: "user", content: "Please respond to the user's unanswered message above." },
        ]);
    });

    test("appends a user turn when the transcript is empty", () => {
        expect(ensureReplyUserTurn({ turns: [], is_retry: true })).toEqual([
            { role: "user", content: "Please answer again." },
        ]);
    });
});
