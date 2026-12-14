import { describe, expect, test } from "bun:test";
import coordinatorRequestBlock from "./coordinator-request-block";
import coordinatorRequestOutcomeMessage from "./coordinator-request-outcome-message";

describe("coordinatorRequestBlock", () => {
    test("names who asked and fences what the worker wrote", () => {
        const block = coordinatorRequestBlock({
            request_id: 4,
            bot: "Ada (bot 3)",
            user: "Sam",
            place: "in its own chat",
            computer: "main (#1)",
            title: "Install ffmpeg",
            request: "Install ffmpeg system-wide.",
            reason: "To cut the videos.",
        });

        expect(block).toContain(`Request #4 to you, "Install ffmpeg", from Ada (bot 3), working for Sam in its own chat, about the computer main (#1).`);
        expect(block).toContain("```\nRequest: Install ffmpeg system-wide.\n\nWhy: To cut the videos.\n```");
    });

    test("a fence outlasts any backticks the worker wrote", () => {
        const block = coordinatorRequestBlock({
            request_id: 1,
            bot: "Ada",
            user: "Sam",
            place: "in its own chat",
            title: "x",
            request: "Run ````rm -rf````",
            reason: "y",
        });

        expect(block).toContain("`````\nRequest:");
        expect(block).not.toContain("about the computer");
    });
});

describe("coordinatorRequestOutcomeMessage", () => {
    test("says what happened and what to do next", () => {
        expect(coordinatorRequestOutcomeMessage({ request_id: 2, status: "done", title: "Add me to Ops", answer: "Added." })).toBe(
            "I did what you asked (request #2: Add me to Ops).\n\nAdded.\n\nCheck it took, then carry on with the work that needed it.",
        );
        expect(coordinatorRequestOutcomeMessage({ request_id: 2, status: "rejected", title: "x" })).toContain("The super admin rejected your request #2: x.");
        expect(coordinatorRequestOutcomeMessage({ request_id: 2, status: "failed", title: "x", answer: "Stopped." })).toContain("didn't get an answer.\n\nStopped.");
    });
});
