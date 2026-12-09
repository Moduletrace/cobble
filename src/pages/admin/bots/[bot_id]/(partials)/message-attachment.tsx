import Img from "@moduletrace/twui/layout/Img";
import Span from "@moduletrace/twui/layout/Span";
import type { BotMessageAttachment, FilePreviewItem } from "@/src/types";
import FilePreviewLink from "@/src/components/general/file-preview-link";
import AttachmentIcon from "./attachment-icon";
import { twMerge } from "tailwind-merge";

type Props = BotMessageAttachment & {
    gallery?: FilePreviewItem[];
};

/**
 * One file on a message: an image as a thumbnail, a video as a muted
 * autoplay tile (its first frames, played in place, click to open the
 * preview), anything else as a named chip. An image opens the file in the
 * preview and steps through the message's other media (`gallery`). Images
 * and videos share one tile height so a message's media line up.
 */
export default function MessageAttachment({
    name,
    media_type,
    url,
    thumbnail_url,
    size,
    full_path,
    gallery,
}: Props) {
    if (media_type == "image") {
        return (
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
                    className="h-32 w-32 rounded-default-lg border border-solid border-hairline object-cover"
                />
            </FilePreviewLink>
        );
    }

    if (media_type == "video") {
        return (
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
                <video
                    src={url}
                    title={name}
                    controls={false}
                    muted
                    autoPlay
                    preload="metadata"
                    playsInline
                    className={twMerge(
                        "h-32 w-48 rounded-default-lg border border-solid border-hairline bg-sunken object-cover",
                        "pointer-events-none",
                    )}
                />
            </FilePreviewLink>
        );
    }

    return (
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
}
