import attachmentNumberLabel from "./attachment-number-label";
import messageRefIds from "./message-ref-ids";

/**
 * What a ref stands for: a bot's name and role, a workspace's name, or a
 * file attached to the message (`media`, keyed by media id).
 */
export type MessageRefNames = {
    bots: Map<number, { name: string; role?: string | null }>;
    workspaces: Map<number, { name: string }>;
    /** Files sent with the message, each as `image 2 of 3` (when numbered) plus its name. */
    media?: Map<number, { name: string; label?: string }>;
};

/**
 * A line telling the bot who and what a user message mentions, e.g.
 * `[Mentions: [bot:3] is Ada (Researcher); [workspace:2] is the workspace "Launch"]`.
 * Refs missing from `names` (the user can't reach them) are left out;
 * nothing is returned when none are known.
 */
export default function describeMessageRefs({ text, names }: { text: string; names: MessageRefNames }) {
    const { bot_ids, workspace_ids, media_ids } = messageRefIds({ texts: [text] });
    const parts: string[] = [];

    for (const id of bot_ids) {
        const bot = names.bots.get(id);

        if (bot) parts.push(`[bot:${id}] is ${bot.name}${bot.role ? ` (${bot.role})` : ""}`);
    }

    for (const id of workspace_ids) {
        const workspace = names.workspaces.get(id);

        if (workspace) parts.push(`[workspace:${id}] is the workspace "${workspace.name}"`);
    }

    for (const id of media_ids) {
        const file = names.media?.get(id);

        if (file) parts.push(`[media:${id}] is ${file.label ? `${file.label}: ` : ""}"${file.name}"`);
    }

    return parts.length ? `[Mentions: ${parts.join("; ")}]` : "";
}

/**
 * The files of one message as `[media:]` names: each media id to its
 * number label and file name, so a user's `[media:ID]` pill resolves to
 * the file that actually went with that message (never another message's
 * file, never one the user only named in text).
 */
export function messageMediaNames({
    attachments = [],
}: {
    attachments?: { id: number; name: string; media_type?: string | null }[];
}) {
    const names = new Map<number, { name: string; label?: string }>();

    attachments.forEach((file, index) => {
        names.set(Number(file.id), {
            name: file.name,
            label:
                attachmentNumberLabel({ items: attachments, media_type: file.media_type, index }) || undefined,
        });
    });

    return names;
}
