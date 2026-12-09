import { describe, expect, test } from "bun:test";
import type { BotMessageAttachment, BotWithLastMessage, WorkspaceWithActivity } from "@/src/types";
import searchMentionItems from "./search-mention-items";

const bots = [
    { id: 1, name: "Cobble" },
    { id: 2, name: "Researcher" },
    { id: 3, name: "Archive reader" },
] as BotWithLastMessage[];

const workspaces = [
    { id: 1, name: "Launch", unread: 0 },
    { id: 2, name: "Old launch", archived: 1, unread: 0 },
] as WorkspaceWithActivity[];

describe("searchMentionItems", () => {
    test("puts names starting with the query first", () => {
        const items = searchMentionItems({ kind: "bot", query: "r", bots, workspaces });

        expect(items.map((item) => item.id)).toEqual([2, 3]);
    });

    test("offers every bot for an empty query", () => {
        expect(searchMentionItems({ kind: "bot", query: "", bots, workspaces })).toHaveLength(3);
    });

    test("leaves archived workspaces out", () => {
        const items = searchMentionItems({ kind: "workspace", query: "launch", bots, workspaces });

        expect(items.map((item) => item.label)).toEqual(["Launch"]);
    });

    test("offers attached files beside bots under @, files first", () => {
        const attachments = [
            { id: 81, name: "ceo.png", media_type: "image" },
            { id: 82, name: "director.png", media_type: "image" },
            { id: 83, name: "onboarding.md", media_type: "document" },
        ] as BotMessageAttachment[];

        const items = searchMentionItems({ kind: "bot", query: "", bots, workspaces, attachments });

        expect(items.slice(0, 3).map((item) => [item.kind, item.id])).toEqual([
            ["media", 81],
            ["media", 82],
            ["media", 83],
        ]);
        expect(items[1]!.number_label).toBe("image 2 of 2, attachment 2 of 3");
        expect(items[0]!.search).toContain("image 1 of 2");
    });

    test("keeps the bots beside the files when both fill the menu", () => {
        const attachments = [81, 82, 83, 84, 85, 86].map((id) => ({
            id,
            name: `file-${id}.png`,
            media_type: "image",
        })) as BotMessageAttachment[];

        const items = searchMentionItems({ kind: "bot", query: "", bots, workspaces, attachments });

        expect(items.map((item) => item.kind)).toEqual([
            "media",
            "media",
            "media",
            "media",
            "media",
            "media",
            "bot",
            "bot",
            "bot",
        ]);
    });

    test("finds an attached file by kind and number, not only its name", () => {
        const attachments = [
            { id: 81, name: "ceo.png", media_type: "image" },
            { id: 82, name: "director.png", media_type: "image" },
        ] as BotMessageAttachment[];

        const by_number = searchMentionItems({ kind: "bot", query: "image 2", bots, workspaces, attachments });

        expect(by_number.map((item) => item.id)).toEqual([82]);
    });
});
