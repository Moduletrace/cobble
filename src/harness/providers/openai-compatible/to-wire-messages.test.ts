import { describe, expect, test } from "bun:test";
import toWireMessages from "./to-wire-messages";

describe("toWireMessages", () => {
    test("a video part goes out as a video_url", () => {
        const [message] = toWireMessages({
            messages: [
                {
                    role: "user",
                    content: [
                        { type: "text", text: "What's in this?" },
                        { type: "video", url: "data:video/mp4;base64,AA", name: "clip.mp4" },
                    ],
                },
            ],
        });

        expect(message).toEqual({
            role: "user",
            content: [
                { type: "text", text: "What's in this?" },
                { type: "video_url", video_url: { url: "data:video/mp4;base64,AA" } },
            ],
        });
    });
});
