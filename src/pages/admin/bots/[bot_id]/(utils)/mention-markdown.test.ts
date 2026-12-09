import { describe, expect, test } from "bun:test";
import Mention from "@tiptap/extension-mention";
import { MarkdownManager } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import { MentionMarkdown, mentionRef } from "./mention-markdown";

/** The extension as the composer builds it: mentionKind is a declared attr. */
const MentionWithKind = Mention.extend({
    ...MentionMarkdown,
    addAttributes() {
        return {
            ...(this.parent ? this.parent() : {}),
            mentionKind: {
                default: null,
                parseHTML: (element: HTMLElement) => element.getAttribute("data-mention-kind"),
                renderHTML: (attributes: Record<string, unknown>) =>
                    attributes.mentionKind ? { "data-mention-kind": String(attributes.mentionKind) } : {},
            },
        };
    },
});

const markdown = new MarkdownManager({
    extensions: [StarterKit.configure({ heading: false }), MentionWithKind],
});

const roundTrip = (text: string) => markdown.serialize(markdown.parse(text)).trim();

describe("mention markdown", () => {
    test("reads bot and workspace refs as mentions", () => {
        const doc = markdown.parse("Ask [bot:3] about [workspace:2]");
        const nodes = doc.content?.[0]?.content || [];
        const mentions = nodes.filter((node) => node.type == "mention");

        expect(mentions.map((node) => [node.attrs?.id, node.attrs?.mentionSuggestionChar])).toEqual([
            ["3", "@"],
            ["2", "#"],
        ]);
    });

    test("reads a media ref as a media mention and writes it back", () => {
        const doc = markdown.parse("Look at [media:9] please");
        const nodes = doc.content?.[0]?.content || [];
        const mentions = nodes.filter((node) => node.type == "mention");

        expect(mentions.map((node) => [node.attrs?.id, node.attrs?.mentionKind, node.attrs?.mentionSuggestionChar])).toEqual([
            ["9", "media", "@"],
        ]);
        expect(roundTrip("Look at [media:9] please")).toBe("Look at [media:9] please");
    });

    test("writes them back as refs, marks staying on the text around them", () => {
        expect(roundTrip("Ask [bot:3] about **[workspace:2] now**")).toBe("Ask [bot:3] about [workspace:2] **now**");
        expect(roundTrip("_Ask_ [bot:3] `soon`")).toBe("*Ask* [bot:3] `soon`");
        expect(roundTrip("> quoted\n\nreply to [bot:4]")).toBe("> quoted\n\nreply to [bot:4]");
    });

    test("leaves markdown links alone", () => {
        const doc = markdown.parse("[bot:3](https://example.com)");
        const nodes = doc.content?.[0]?.content || [];

        expect(nodes.some((node) => node.type == "mention")).toBe(false);
    });

    test("mentionRef defaults to a bot", () => {
        expect(mentionRef({ id: 5, char: "#" })).toBe("[workspace:5]");
        expect(mentionRef({ id: 5 })).toBe("[bot:5]");
        expect(mentionRef({ id: 9, kind: "media" })).toBe("[media:9]");
    });
});
