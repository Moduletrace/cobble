import { describe, expect, test } from "bun:test";
import callContextParts from "./call-context-parts";

describe("callContextParts", () => {
    test("reads as the system prompt, the tools, then the conversation", () => {
        const parts = callContextParts({
            messages: [
                { role: "system", content: "You are a bot." },
                { role: "user", content: "List my files." },
                {
                    role: "assistant",
                    content: null,
                    tool_calls: [{ id: "call_1", name: "list_files", arguments: `{"folder":"a"}` }],
                },
                { role: "tool", tool_call_id: "call_1", content: "a.md" },
            ],
            tools: [{ name: "list_files", description: "Lists files.", parameters: { type: "object" } }],
        });

        expect(parts.map((part) => part.role)).toEqual(["system", "definition", "user", "assistant", "tool"]);
        expect(parts[1]).toMatchObject({ name: "list_files", text: "Lists files." });
        expect(JSON.parse(parts[3]!.data!)).toEqual({
            tool_calls: [{ name: "list_files", arguments: `{"folder":"a"}` }],
        });
        expect(parts[4]).toMatchObject({ name: "list_files", text: "a.md" });
    });

    test("names media instead of keeping its bytes", () => {
        const bytes = "A".repeat(4096);
        const [part] = callContextParts({
            messages: [
                {
                    role: "user",
                    content: [
                        { type: "text", text: "Look." },
                        { type: "image", url: `data:image/png;base64,${bytes}`, name: "shot.png" },
                        { type: "video", url: "https://example.com/a.mp4" },
                        { type: "audio", data: bytes, format: "mp3" },
                    ],
                },
            ],
        });

        expect(part?.text).toBe(
            `Look.\n\n[Image "shot.png": image/png, 3 KB]\n\n[Video: https://example.com/a.mp4]\n\n[Audio: mp3, 3 KB]`,
        );
    });

    test("keeps echoed reasoning only where it can be read", () => {
        const [part] = callContextParts({
            messages: [
                { role: "assistant", content: "Hi.", reasoning_details: [{ text: "Greet." }, { data: "encrypted" }] },
            ],
        });

        expect(JSON.parse(part!.data!)).toEqual({ reasoning: "Greet." });
    });
});
