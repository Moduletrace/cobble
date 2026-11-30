import { describe, expect, test } from "bun:test";
import askSessionBarText from "./ask-session-bar-text";

describe("askSessionBarText", () => {
    test("a crew request names who asked", () => {
        expect(askSessionBarText({ ask: { kind: "ask", requester_name: "Writer" } })).toBe(
            "This session is a crew request from Writer.",
        );
    });

    test("a hand-over says it is a task handed over", () => {
        expect(askSessionBarText({ ask: { kind: "hand_over", requester_name: "Coordinator" } })).toBe(
            "This session is a task Coordinator handed over.",
        );
        expect(askSessionBarText({ ask: { kind: "hand_over", requester_name: null } })).toBe(
            "This session is a task handed over by another bot.",
        );
    });
});
