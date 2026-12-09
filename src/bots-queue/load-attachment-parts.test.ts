import { afterAll, describe, expect, mock, test } from "bun:test";
import type { MessageMediaRow } from "@/src/functions/backend/db/bots/grab-messages-media";
import type { BotMessageWithAttachments } from "@/src/types";

/**
 * The numbered words in front of each loaded file: the same words the user
 * sees on the file itself, so "image 2" in their message names this part.
 */
const video: MessageMediaRow = {
    id: 81,
    title: "launch.mp4",
    media_type: "video",
    mime_type: "mp4",
    media_write_path: "missing/launch.mp4",
} as MessageMediaRow;
const ceo: MessageMediaRow = {
    id: 82,
    title: "ceo.jpg",
    media_type: "image",
    mime_type: "jpeg",
    media_write_path: "missing/ceo.jpg",
} as MessageMediaRow;
const director: MessageMediaRow = {
    id: 83,
    title: "director.jpg",
    media_type: "image",
    mime_type: "jpeg",
    media_write_path: "missing/director.jpg",
} as MessageMediaRow;
const onboarding: MessageMediaRow = {
    id: 84,
    title: "onboarding.pdf",
    media_type: "document",
    mime_type: "pdf",
    media_write_path: "missing/onboarding.pdf",
} as MessageMediaRow;

mock.module("@/src/functions/backend/db/bots/grab-messages-media", () => ({
    default: async () => new Map([[1, [video, ceo, director, onboarding]]]),
}));
mock.module("@/src/functions/backend/db/bot-files/extract-bot-file-text", () => ({
    default: async () => "Welcome aboard.",
}));

afterAll(() => {
    mock.restore();
});

const message = {
    id: 1,
    author: "user",
    text: "video 1 is the reference, image 1 is the CEO",
    attachments: [],
} as unknown as BotMessageWithAttachments;

describe("loadAttachmentParts", () => {
    test("numbers each loaded file by kind and place", async () => {
        const { default: loadAttachmentParts } = await import("./load-attachment-parts");

        const parts = await loadAttachmentParts({ messages: [message] });
        const texts = parts.get(1)!.filter((p) => p.type == "text").map((p) => p.text);

        expect(texts).toContain(`[Attached video 1 of 1, attachment 1 of 4: "launch.mp4", media id 81 is missing on the server.]`);
        expect(texts).toContain(`[Attached image 1 of 2, attachment 2 of 4: "ceo.jpg", media id 82 is missing on the server.]`);
        expect(texts).toContain(`[Attached image 2 of 2, attachment 3 of 4: "director.jpg", media id 83 is missing on the server.]`);
        expect(texts.some((text) => text.startsWith(`Attached document 1 of 1, attachment 4 of 4: "onboarding.pdf", media id 84:`))).toBe(true);
    });
});
