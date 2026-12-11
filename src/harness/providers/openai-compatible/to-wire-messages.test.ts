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

    test("echoes tool_calls extra_content for Google Gemini and omits it for OpenAI", () => {
        const extra_content = { google: { thought_signature: "sig_123" } };
        const messages = [
            {
                role: "assistant" as const,
                content: null,
                reasoning_details: [{ type: "reasoning.encrypted", data: "enc_abc" }],
                tool_calls: [
                    {
                        id: "c1",
                        name: "browser_tabs",
                        arguments: "{}",
                        extra_content,
                    },
                ],
            },
        ];

        expect(toWireMessages({ messages, kind: "google" })[0]).toEqual({
            role: "assistant",
            content: null,
            tool_calls: [
                {
                    id: "c1",
                    type: "function",
                    function: { name: "browser_tabs", arguments: "{}" },
                    extra_content,
                },
            ],
        });

        expect(toWireMessages({ messages, kind: "openrouter" })[0]).toEqual({
            role: "assistant",
            content: null,
            reasoning_details: [{ type: "reasoning.encrypted", data: "enc_abc" }],
            tool_calls: [
                {
                    id: "c1",
                    type: "function",
                    function: { name: "browser_tabs", arguments: "{}" },
                    extra_content,
                },
            ],
        });

        expect(toWireMessages({ messages, kind: "openai" })[0]).toEqual({
            role: "assistant",
            content: null,
            tool_calls: [
                {
                    id: "c1",
                    type: "function",
                    function: { name: "browser_tabs", arguments: "{}" },
                },
            ],
        });
    });
});
