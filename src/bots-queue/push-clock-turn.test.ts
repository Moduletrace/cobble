import { describe, expect, test } from "bun:test";
import type { HarnessMessage } from "@/src/harness/types";
import pushClockTurn from "./push-clock-turn";

const now = new Date("2026-12-28T09:22:21.000Z");
const clock = "[Added by the app, not written by the user. Now: Mon, 28 Dec 2026 09:22:21 GMT.]";

describe("pushClockTurn", () => {
    test("adds the time to the last user turn, leaving the caller's messages alone", () => {
        const messages: HarnessMessage[] = [
            { role: "user", content: "Hi" },
            { role: "assistant", content: "Hello" },
            { role: "user", content: "What day is it?" },
        ];
        const next = pushClockTurn({ messages, now });

        expect(next.slice(0, 2)).toEqual(messages.slice(0, 2));
        expect(next[2]).toEqual({ role: "user", content: `What day is it?\n\n${clock}` });
        expect(messages[2]!.content).toBe("What day is it?");
    });

    test("keeps an attachment beside it", () => {
        const image = { type: "image_url", image_url: { url: "data:image/png;base64,AA" } } as never;
        const next = pushClockTurn({ messages: [{ role: "user", content: [image] }], now });

        expect(next[0]!.content).toEqual([image, { type: "text", text: clock }]);
    });
});
