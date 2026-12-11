import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import HarnessError from "../harness-error";
import type { HarnessCandidate, HarnessMessage } from "../types";

let seen: { slug: string; parts: string[] }[] = [];
let native_video_fails = true;
let force_fail = false;
let reads = 0;

const candidate: HarnessCandidate = {
    key: "1:meta/muse-ember-1.1:free",
    provider: { id: 1, kind: "openrouter", base_url: "https://openrouter.ai/api/v1" },
    model: {
        slug: "meta/muse-ember-1.1:free",
        input_modalities: ["text", "image", "video", "file", "audio"],
        output_modalities: ["text"],
        supports_tools: true,
    },
    source: "pinned",
};

mock.module("../providers/grab-harness-adapter", () => ({
    default: () => ({
        chat: async ({ candidate: c, messages }: { candidate: HarnessCandidate; messages: HarnessMessage[] }) => {
            const parts: string[] = [];

            for (const message of messages) {
                if (!message.content || typeof message.content == "string") continue;
                for (const part of message.content) parts.push(part.type);
            }

            seen.push({ slug: c.model.slug, parts });

            if (force_fail || (native_video_fails && parts.includes("video"))) {
                throw new HarnessError({
                    message:
                        "OpenRouter: No allowed providers are available for the selected model. Providers serving meta/muse-ember-1.1-20261208:free: meta, but your account's allowed-providers setting permits only: xai, google-vertex",
                    status: 404,
                    candidate_key: c.key,
                });
            }

            return { text: "Seen it.", tool_calls: [], usage: { prompt_tokens: 1, completion_tokens: 1 } };
        },
    }),
}));
mock.module("@/src/functions/backend/db/harness/grab-harness-setting", () => ({
    default: async () => ({ options: {} }),
}));
/**
 * `grabChatParams` itself, not a stub: this file's stub leaked into
 * `grab-chat-params.test.ts` whenever this file ran first (Bun's
 * `mock.restore()` doesn't undo `mock.module`), so that suite read
 * empty params. The real one works here too, since the setting above
 * is stubbed to no options.
 */

mock.module("../usage/record-harness-usage", () => ({
    default: async () => {},
}));
mock.module("../resolve/grab-model-rest-ms", () => ({
    default: async () => 1000,
}));

const generateText = (await import("./generate-text")).default;
const MediaReadings = (await import("../media/media-readings")).default;
const videoRefusals = (await import("../media/video-refusals")).default;

beforeEach(() => {
    /**
     * Refusals and media readings are process-wide, so a test that had
     * either would change the next test's first call.
     */
    videoRefusals.clear();
    MediaReadings.clear();
});

afterAll(() => {
    mock.restore();
});

const read_video = async () => {
    reads++;
    return "A cat crosses the yard.";
};

const messages: HarnessMessage[] = [
    { role: "system", content: "You are a bot." },
    {
        role: "user",
        content: [
            { type: "text", text: "What's in this video?" },
            { type: "video", url: "data:video/mp4;base64,AAAA", name: "clip.mp4" },
        ],
    },
];

describe("generateText", () => {
    test("a native video rejection retries the same candidate with the video read, not a fallback model", async () => {
        seen = [];
        native_video_fails = true;
        reads = 0;
        const progress_lines: string[] = [];

        const result = await generateText({
            messages,
            candidates: [candidate],
            read_video,
            on_progress: async (text) => {
                progress_lines.push(text);
            },
        });

        expect(result.candidate).toBe(candidate);
        expect(result.text).toBe("Seen it.");
        expect(seen.length).toBe(2);
        expect(seen[0]?.parts).toContain("video");
        expect(seen[1]?.parts).not.toContain("video");
        expect(reads).toBe(1);
        expect(progress_lines.some((line) => line.includes("Sending the video to"))).toBe(true);
        expect(progress_lines.some((line) => line.includes("can't take the video"))).toBe(true);
    });

    test("the sending status is not announced for a video in older history", async () => {
        seen = [];
        native_video_fails = false;
        const progress_lines: string[] = [];

        const with_follow_up: HarnessMessage[] = [
            ...messages,
            { role: "assistant", content: "A cat crosses the yard." },
            { role: "user", content: "And what style is it in?" },
        ];

        await generateText({
            messages: with_follow_up,
            candidates: [candidate],
            read_video,
            on_progress: async (text) => {
                progress_lines.push(text);
            },
        });

        expect(progress_lines.some((line) => line.includes("Sending the video"))).toBe(false);
    });

    test("the refusal is not announced for a video in older history", async () => {
        seen = [];
        native_video_fails = true;
        reads = 0;
        const progress_lines: string[] = [];

        const with_follow_up: HarnessMessage[] = [
            ...messages,
            { role: "assistant", content: "A cat crosses the yard." },
            { role: "user", content: "And what style is it in?" },
        ];

        await generateText({
            messages: with_follow_up,
            candidates: [candidate],
            read_video,
            on_progress: async (text) => {
                progress_lines.push(text);
            },
        });

        expect(progress_lines.some((line) => line.includes("can't take the video"))).toBe(false);
    });

    test("a video the provider refused is read, not sent again, on the next turn", async () => {
        seen = [];
        native_video_fails = true;
        reads = 0;
        const progress_lines: string[] = [];

        await generateText({
            messages,
            candidates: [candidate],
            read_video,
            on_progress: async (text) => {
                progress_lines.push(text);
            },
        });

        expect(seen.length).toBe(2);
        expect(seen[0]?.parts).toContain("video");
        expect(progress_lines.some((line) => line.includes("can't take the video"))).toBe(true);

        seen = [];
        progress_lines.length = 0;

        const with_follow_up: HarnessMessage[] = [
            ...messages,
            { role: "assistant", content: "A cat crosses the yard." },
            { role: "user", content: "And what style is it in?" },
        ];

        await generateText({
            messages: with_follow_up,
            candidates: [candidate],
            read_video,
            on_progress: async (text) => {
                progress_lines.push(text);
            },
        });

        expect(seen.length).toBe(1);
        expect(seen[0]?.parts).not.toContain("video");
        expect(progress_lines.some((line) => line.includes("can't take the video"))).toBe(false);
        expect(progress_lines.some((line) => line.includes("Sending the video"))).toBe(false);
    });

    test("a tool-loop step after an assistant turn does not re-announce the earlier video", async () => {
        seen = [];
        native_video_fails = false;
        const progress_lines: string[] = [];

        const tool_step_messages: HarnessMessage[] = [
            ...messages,
            {
                role: "assistant",
                content: "",
                tool_calls: [{ id: "call-1", name: "lookup", arguments: "{}" }],
            },
            { role: "tool", tool_call_id: "call-1", content: "found" },
        ];

        await generateText({
            messages: tool_step_messages,
            candidates: [candidate],
            read_video,
            on_progress: async (text) => {
                progress_lines.push(text);
            },
        });

        expect(progress_lines.some((line) => line.includes("Sending the video"))).toBe(false);
        expect(progress_lines.some((line) => line.includes("can't take the video"))).toBe(false);
    });

    test("a new video after a remembered refusal is read directly without repeating the refusal", async () => {
        seen = [];
        native_video_fails = true;
        reads = 0;
        const progress_lines: string[] = [];

        await generateText({
            messages,
            candidates: [candidate],
            read_video,
            on_progress: async (text) => {
                progress_lines.push(text);
            },
        });

        expect(seen.length).toBe(2);
        expect(reads).toBe(1);
        expect(progress_lines.some((line) => line.includes("can't take the video"))).toBe(true);

        seen = [];
        reads = 0;
        progress_lines.length = 0;

        const next_video_messages: HarnessMessage[] = [
            { role: "system", content: "You are a bot." },
            {
                role: "user",
                content: [
                    { type: "text", text: "What about this one?" },
                    { type: "video", url: "data:video/mp4;base64,BBBB", name: "clip-2.mp4" },
                ],
            },
        ];

        await generateText({
            messages: next_video_messages,
            candidates: [candidate],
            read_video,
            on_progress: async (text) => {
                progress_lines.push(text);
            },
        });

        expect(seen.length).toBe(1);
        expect(seen[0]?.parts).not.toContain("video");
        expect(reads).toBe(1);
        expect(progress_lines.some((line) => line.includes("Sending the video"))).toBe(false);
        expect(progress_lines.some((line) => line.includes("can't take the video"))).toBe(false);
    });

    test("a video-shaped rejection with no video in the messages does not retry", async () => {
        seen = [];
        native_video_fails = true;
        force_fail = true;
        reads = 0;

        const no_video: HarnessMessage[] = [
            { role: "system", content: "You are a bot." },
            { role: "user", content: "What's in this video?" },
        ];

        await expect(
            generateText({ messages: no_video, candidates: [candidate], read_video }),
        ).rejects.toThrow("No allowed providers");
        expect(seen.length).toBe(1);
        expect(reads).toBe(0);

        force_fail = false;
    });
});
