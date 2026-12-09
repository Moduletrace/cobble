import Stack from "@moduletrace/twui/layout/Stack";
import Img from "@moduletrace/twui/layout/Img";
import Span from "@moduletrace/twui/layout/Span";
import type { BotMessageAttachment, FilePreviewItem } from "@/src/types";
import FilePreviewLink from "@/src/components/general/file-preview-link";
import AttachmentIcon from "./attachment-icon";

type Props = BotMessageAttachment & {
    gallery?: FilePreviewItem[];
    /**
     * The words for this file among its message's (`image 2 of 3`), shown
     * above it so the user can name it back to the bot; nothing for a lone
     * file.
     */
    number_label?: string;
};

/**
 * One file on a message: an image as a thumbnail, a video as an inline
 * player (its first frame, played in place), anything else as a named
 * chip. An image opens the file in the preview and steps through the
 * message's other media (`gallery`); a video plays where it sits. With
 * several files the shared number sits above each one.
 */
export default function MessageAttachment({
    name,
    media_type,
    url,
    thumbnail_url,
    size,
    full_path,
    gallery,
    number_label,
}: Props) {
    const content =
        media_type == "image" ? (
            <FilePreviewLink
                name={name}
                url={url}
                media_type={media_type}
                size={size}
                full_path={full_path}
                gallery={gallery}
                title={name}
                className="block"
            >
                <Img
                    src={thumbnail_url || url}
                    alt={name}
                    className="max-h-48 max-w-64 rounded-default-lg border border-solid border-hairline object-cover"
                />
            </FilePreviewLink>
        ) : media_type == "video" ? (
            <video
                src={url}
                title={name}
                controls
                preload="metadata"
                playsInline
                className="max-h-48 max-w-64 rounded-default-lg border border-solid border-hairline bg-sunken object-cover"
            />
        ) : (
            <FilePreviewLink
                name={name}
                url={url}
                media_type={media_type}
                size={size}
                full_path={full_path}
                title={name}
                className="flex max-w-64 items-center gap-2 rounded-default-lg border border-solid border-hairline bg-surface px-3 py-2 text-[13px] leading-[18px] text-ink no-underline hover:border-hairline-strong"
            >
                <AttachmentIcon media_type={media_type} />
                <Span className="truncate">{name}</Span>
            </FilePreviewLink>
        );

    return (
        <Stack className="gap-1!">
            {number_label ? (
                <Span className="max-w-64 truncate text-[11px] leading-[14px] text-ink-secondary">{number_label}</Span>
            ) : null}
            {content}
        </Stack>
    );
}
