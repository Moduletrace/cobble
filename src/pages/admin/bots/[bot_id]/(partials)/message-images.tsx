import { useContext, useMemo } from "react";
import Row from "@moduletrace/twui/layout/Row";
import type { BotMessageAttachment, BotMessageWithAttachments, MediaType, PublicBotFile } from "@/src/types";
import filePreviewKind from "@/src/utils/file-preview-kind";
import imagePreviewGallery from "@/src/utils/image-preview-gallery";
import liveFileRefIds from "@/src/utils/live-file-ref-ids";
import { SessionGalleryContext } from "../(data)/session-gallery-context";
import useReferencedFiles from "../(hooks)/use-referenced-files";
import MessageAttachment from "./message-attachment";

type Props = {
    message: BotMessageWithAttachments;
};

/**
 * A referenced file as an attachment, so the section shows both the same
 * way: its `bot_files` id doubles as the attachment id (nothing else on
 * the message carries that id).
 */
function fileToAttachment({ file }: { file: PublicBotFile }): BotMessageAttachment {
    return {
        id: file.id,
        name: file.name,
        media_type: file.media_type as MediaType,
        url: file.url,
        thumbnail_url: file.thumbnail_url,
        file_id: file.id,
        full_path: file.full_path,
        size: file.size,
    };
}

/**
 * The media a bot message is about, under its text: the pictures and
 * videos attached to it and the picture/video files it names (`[file:ID]`),
 * each a thumbnail or an inline player. In a thread an image opens the
 * conversation's gallery (every picture and video in the session, bot and
 * user); on their own, one gallery of this message's media, so opening one
 * steps through the others. A file named twice (attached and referenced)
 * shows once; refs inside longer code never render as chips, so they show
 * no picture either. Nothing renders when the message names neither.
 */
export default function MessageImages({ message }: Props) {
    const session_gallery = useContext(SessionGalleryContext);
    const attachments = message.attachments || [];
    const ref_ids = useMemo(
        () =>
            liveFileRefIds({ text: message.text || "" }).filter(
                (id) => !attachments.some((it) => it.file_id == id),
            ),
        [message.text, message.attachments],
    );
    const referenced = useReferencedFiles({ file_ids: ref_ids });

    const referenced_media: PublicBotFile[] = [];

    for (const file of referenced) {
        if (!file || !file.url) continue;

        const kind = filePreviewKind({ name: file.name, media_type: file.media_type });

        if (kind == "image" || kind == "video") referenced_media.push(file);
    }

    const media = [
        ...attachments
            .filter((it) => it.media_type == "image" || it.media_type == "video")
            .map((it) => ({ key: `attachment-${it.id}`, media: it })),
        ...referenced_media.map((file) => ({ key: `file-${file.id}`, media: fileToAttachment({ file }) })),
    ];

    if (!media.length) return null;

    const gallery = session_gallery ?? imagePreviewGallery({ items: media.map((it) => it.media) });

    return (
        <Row itemsStart className="max-w-full gap-2!">
            {media.map((it) => (
                <MessageAttachment key={it.key} {...it.media} gallery={gallery} />
            ))}
        </Row>
    );
}
