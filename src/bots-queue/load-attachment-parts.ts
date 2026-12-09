import mediaFilePath from "@/src/utils/media-file-path";
import { AppData } from "@/src/data/app-data";
import grabMessagesMedia, {
    type MessageMediaRow,
} from "@/src/functions/backend/db/bots/grab-messages-media";
import type { HarnessContentPart } from "@/src/harness/types";
import type { BotMessageWithAttachments } from "@/src/types";
import extractBotFileText from "@/src/functions/backend/db/bot-files/extract-bot-file-text";
import describeAttachment from "./describe-attachment";
import liveAttachmentMessages from "./live-attachment-messages";

type Params = {
    /**
     * The conversation a reply reads, oldest first.
     */
    messages: BotMessageWithAttachments[];
};

/**
 * The files of the latest few messages that have any
 * (`liveAttachmentMessages`), as model input by message id: images,
 * audio and video as themselves (a model that can't take them gets the
 * first two read first, and a video it can't take described in text),
 * documents as their text. Older files are only named
 * (`botMessagesToHarness`).
 */
export default async function loadAttachmentParts({ messages }: Params) {
    const media = await grabMessagesMedia({ message_ids: liveAttachmentMessages({ messages }) });
    const parts = new Map<number, HarnessContentPart[]>();

    for (const [message_id, files] of media) {
        parts.set(
            message_id,
            (
                await Promise.all(files.map((file, index) => fileToParts({ file, files, index })))
            ).flat(),
        );
    }

    return parts;
}

async function fileToParts({
    file,
    files,
    index,
}: {
    file: MessageMediaRow;
    files: MessageMediaRow[];
    index: number;
}): Promise<HarnessContentPart[]> {
    const name = file.title || `file ${file.id}`;
    /**
     * Its numbered place among the message's files, the same words the
     * user sees on the file, and its own id, so a bot can name it back to
     * a tool (`set_picture` and `update_workspace` take one) instead of
     * guessing which file the user means.
     */
    const label = describeAttachment({ name, id: file.id!, items: files, index, media_type: file.media_type });
    /**
     * A numbered label already names its kind (`image 2 of 3: ...`), so the
     * heading adds no kind word of its own; a lone file's label has none to
     * give, and keeps the word as before.
     */
    const headed = (kind: string) => (files.length > 1 ? label : `${kind} ${label}`);

    if (file.media_type == "document") {
        /**
         * Read from the file each time: no text is kept outside
         * knowledgebases.
         */
        const text = (
            await extractBotFileText({
                write_path: file.media_write_path,
                name: file.title,
                mime_type: file.mime_type,
            }).catch(() => null)
        )?.trim();

        if (!text) {
            return [{ type: "text", text: `[Attached ${headed("file")}: its text couldn't be read.]` }];
        }

        const cut = text.length > AppData.BotAttachmentMaxTextChars;

        return [
            {
                type: "text",
                text: `Attached ${headed("file")}:\n\n${text.slice(0, AppData.BotAttachmentMaxTextChars)}${cut ? `\n\n[The rest of "${name}" was cut: it's ${text.length} characters long.]` : ""}`,
            },
        ];
    }

    const absolute = mediaFilePath({ write_path: file.media_write_path });
    const disk = absolute ? Bun.file(absolute) : null;

    if (!disk || !(await disk.exists())) {
        return [{ type: "text", text: `[Attached ${headed("file")} is missing on the server.]` }];
    }

    const base64 = Buffer.from(await disk.arrayBuffer()).toString("base64");

    if (file.media_type == "image") {
        /**
         * Generated images store a full `image/png`; uploads a bare subtype.
         */
        const subtype = (file.mime_type || "").replace(/^image\//i, "").toLowerCase() || "jpeg";

        return [
            { type: "text", text: `[Attached ${headed("image")}]` },
            { type: "image", url: `data:image/${subtype};base64,${base64}`, name },
        ];
    }

    if (file.media_type == "video") {
        /**
         * Generated videos store a full `video/mp4`; uploads a bare subtype.
         * Either way the data URL takes the subtype alone.
         */
        const subtype = (file.mime_type || "").replace(/^video\//i, "").toLowerCase() || "mp4";

        return [
            { type: "text", text: `[Attached ${headed("video")}]` },
            {
                type: "video",
                url: `data:video/${subtype == "mov" ? "quicktime" : subtype};base64,${base64}`,
                name,
            },
        ];
    }

    return [
        { type: "text", text: `[Attached ${headed("audio")}]` },
        { type: "audio", data: base64, format: file.mime_type || "mp3", name },
    ];
}
