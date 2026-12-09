import type { JSONContent, MarkdownParseHelpers, MarkdownToken } from "@tiptap/core";
import {
    composerMentionChar,
    ComposerMentionKinds,
    type ComposerMentionChar,
} from "../(data)/composer-mention-kinds";

const RefPattern = /^\[(bot|workspace|media):(\d+)\](?!\()/;

/**
 * How the composer's mention node reads and writes markdown: a bot ref
 * (`botRef`), a workspace ref (`workspaceRef`) or a media ref
 * (`mediaRef`, a file attached to the message itself), so a draft or a sent
 * message holds the same refs bots write. A ref followed by `(` is a
 * markdown link, not a mention. The kind rides on the node as
 * `mentionKind`, since `@` alone cannot tell a bot from a file.
 */
export const MentionMarkdown = {
    markdownTokenizer: {
        name: "mention",
        level: "inline" as const,
        start(src: string) {
            const match = src.match(/\[(bot|workspace|media):\d+\](?!\()/);

            return match?.index ?? -1;
        },
        tokenize(src: string) {
            const match = src.match(RefPattern);

            if (!match) return undefined;

            const kind = match[1] as "bot" | "workspace" | "media";

            return {
                type: "mention",
                raw: match[0],
                attributes: {
                    id: match[2],
                    mentionKind: kind,
                    mentionSuggestionChar: composerMentionChar({ kind }),
                },
            };
        },
    },

    parseMarkdown(token: MarkdownToken, h: MarkdownParseHelpers) {
        return h.createNode("mention", { ...token.attributes, label: null });
    },

    renderMarkdown(node: JSONContent) {
        return mentionRef({
            id: node.attrs?.id,
            kind: node.attrs?.mentionKind,
            char: node.attrs?.mentionSuggestionChar,
        });
    },
};

/**
 * The declared attribute that carries a mention's kind, so a bot and a
 * file picked from the same `@` menu stay told apart in the document and
 * in the HTML it renders. `this.parent()` (Tiptap heightens it for
 * `extend`) keeps the base `id`/`label`/char attributes.
 */
export const MentionKindAttribute = {
    mentionKind: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-mention-kind"),
        renderHTML: (attributes: Record<string, unknown>) =>
            attributes.mentionKind ? { "data-mention-kind": String(attributes.mentionKind) } : {},
    },
} as const;

/**
 * The ref a mention writes: its own kind when it carries one (a media
 * mention), else the char's (`#` a workspace, `@` a bot).
 */
export function mentionRef({
    id,
    kind,
    char,
}: {
    id?: string | number | null;
    kind?: string | null;
    char?: string | null;
}) {
    const resolved =
        kind == "media" || kind == "workspace" || kind == "bot"
            ? kind
            : ComposerMentionKinds[(char || "@") as ComposerMentionChar] || "bot";

    return `[${resolved}:${id}]`;
}
