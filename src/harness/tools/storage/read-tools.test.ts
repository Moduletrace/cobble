import { describe, expect, test } from "bun:test";
import readImageTool from "./read-image-tool";
import readVideoTool from "./read-video-tool";
import transcribeAudioTool from "./transcribe-audio-tool";
import type { StorageToolContext } from "./storage-tool-context";

const context: StorageToolContext = {
    user_id: 1,
    bot_id: 3,
    scopes: [{ scope: "bot", owner_id: 3 }],
};
const signal = new AbortController().signal;

describe("read media tools without a source", () => {
    test("read_image asks for exactly one source", async () => {
        await expect(readImageTool(context).run({ args: {}, signal })).resolves.toContain("exactly one");
        await expect(readImageTool(context).run({ args: { file: "[file:1]", media_id: 2 }, signal })).resolves.toContain(
            "exactly one",
        );
    });

    test("read_video asks for exactly one source", async () => {
        await expect(readVideoTool(context).run({ args: {}, signal })).resolves.toContain("exactly one");
        await expect(
            readVideoTool(context).run({ args: { url: "https://example.com/v.mp4", media_id: 2 }, signal }),
        ).resolves.toContain("exactly one");
    });

    test("transcribe_audio asks for exactly one source", async () => {
        await expect(transcribeAudioTool(context).run({ args: {}, signal })).resolves.toContain("exactly one");
        await expect(
            transcribeAudioTool(context).run({ args: { file: "[file:1]", media_id: 2 }, signal }),
        ).resolves.toContain("exactly one");
    });

    test("a file ref that doesn't parse is refused before any lookup", async () => {
        await expect(readImageTool(context).run({ args: { file: "reports/q3.png" }, signal })).resolves.toContain(
            "[file:ID]",
        );
        await expect(readVideoTool(context).run({ args: { file: "reports/q3.mp4" }, signal })).resolves.toContain(
            "[file:ID]",
        );
        await expect(transcribeAudioTool(context).run({ args: { file: "audio/note.mp3" }, signal })).resolves.toContain(
            "[file:ID]",
        );
    });
});
