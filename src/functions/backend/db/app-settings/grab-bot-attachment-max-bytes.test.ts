import { describe, expect, test } from "bun:test";
import { AppData } from "@/src/data/app-data";
import { botAttachmentMaxMb } from "./grab-bot-attachment-max-bytes";

/**
 * An install that never touched the setting gets the code's default,
 * while zero, a fraction or a number past the ceiling fall back to it
 * too: zero would refuse every attachment and an unbounded number would
 * let one upload take the server's whole body cap.
 */
describe("botAttachmentMaxMb", () => {
    test("uploads, computer imports and Files share a 500 MB ceiling", () => {
        const bytes = 500 * 1024 * 1024;
        expect(botAttachmentMaxMb({})).toBe(500);
        expect(AppData.BotAttachmentMaxMbMax).toBe(500);
        expect(AppData.BotAttachmentMaxBytes).toBe(bytes);
        expect(AppData.BotFileImportMaxBytes).toBe(bytes);
        expect(AppData.StorageBrowserReadMaxBytes).toBe(bytes);
        expect(AppData.VideoOutputMaxBytes).toBe(bytes);
    });

    test("never saved means the default", () => {
        expect(botAttachmentMaxMb({ saved: undefined })).toBe(AppData.BotAttachmentMaxMb);
        expect(botAttachmentMaxMb({ saved: null })).toBe(AppData.BotAttachmentMaxMb);
        expect(botAttachmentMaxMb({ saved: "  " })).toBe(AppData.BotAttachmentMaxMb);
    });

    test("a saved number is the limit", () => {
        expect(botAttachmentMaxMb({ saved: "5" })).toBe(5);
        expect(botAttachmentMaxMb({ saved: "64" })).toBe(64);
        expect(botAttachmentMaxMb({ saved: String(AppData.BotAttachmentMaxMbMax) })).toBe(
            AppData.BotAttachmentMaxMbMax,
        );
    });

    test("the request-body cap covers the ceiling's base64", () => {
        // bunext and Bun 413 before the handler reads the setting, so
        // both caps must fit a file at the ceiling plus its ~4/3 base64.
        expect(AppData.BotAttachmentMaxRequestBodyMb).toBeGreaterThanOrEqual(
            Math.ceil((AppData.BotAttachmentMaxMbMax * 4) / 3),
        );
    });

    test("zero, a fraction, past the ceiling or not a number means the default", () => {
        expect(botAttachmentMaxMb({ saved: "0" })).toBe(AppData.BotAttachmentMaxMb);
        expect(botAttachmentMaxMb({ saved: "-1" })).toBe(AppData.BotAttachmentMaxMb);
        expect(botAttachmentMaxMb({ saved: "1.5" })).toBe(AppData.BotAttachmentMaxMb);
        expect(botAttachmentMaxMb({ saved: String(AppData.BotAttachmentMaxMbMax + 1) })).toBe(
            AppData.BotAttachmentMaxMb,
        );
        expect(botAttachmentMaxMb({ saved: "lots" })).toBe(AppData.BotAttachmentMaxMb);
    });
});
