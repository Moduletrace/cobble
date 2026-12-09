import Button from "@moduletrace/twui/layout/Button";
import Loading from "@moduletrace/twui/elements/Loading";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import { X } from "lucide-react";
import type { PendingAttachment } from "../(hooks)/use-composer-attachments";
import AttachmentIcon from "./attachment-icon";
import ComposerAttachmentPreview from "./composer-attachment-preview";

type Props = Omit<PendingAttachment, "key"> & {
    onRemove: () => void;
    /**
     * The words the bot will use for this file (`image 2 of 3`), or nothing
     * when it is the only file, so no number is shown.
     */
    number_label?: string;
};

/**
 * A file waiting to go with the next message: uploading, ready, or failed
 * (with why, on hover). Removable until sent. An image shows a
 * small preview in place of its icon.
 */
export default function ComposerAttachmentChip({
    name,
    status,
    attachment,
    error,
    preview_url,
    number_label,
    onRemove,
}: Props) {
    const image_src =
        preview_url ||
        (attachment?.media_type == "image"
            ? attachment.thumbnail_url || attachment.url
            : undefined);

    return (
        <Row
            title={number_label ? `${number_label}: ${name}` : name}
            className={`max-w-full gap-2! flex-nowrap items-center rounded-default-lg border border-solid bg-surface pl-3 pr-2 py-1 text-[13px] leading-[18px] ${status == "failed" ? "border-ink text-ink-secondary line-through" : "border-hairline text-ink"}`}
        >
            {status == "uploading" ? (
                <Loading size="smaller" />
            ) : image_src ? (
                <ComposerAttachmentPreview src={image_src} />
            ) : (
                <AttachmentIcon media_type={attachment?.media_type} />
            )}
            {/* {number_label ? (
                <Span className="min-w-0 truncate rounded-default bg-sunken px-1.5 py-px text-[11px] leading-[14px] text-ink-secondary">
                    {number_label}
                </Span>
            ) : null} */}
            <Span className="min-w-0 max-w-44 truncate">{name}</Span>
            <Button
                title={`Remove ${name}`}
                type="button"
                variant="ghost"
                color="gray"
                size="small"
                className="shrink-0 ms-1 p-1!"
                onClick={onRemove}
            >
                <X size={14} aria-hidden />
            </Button>
        </Row>
    );
}
