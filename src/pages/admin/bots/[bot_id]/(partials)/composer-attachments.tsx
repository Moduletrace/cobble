import Row from "@moduletrace/twui/layout/Row";
import attachmentFileKind from "@/src/utils/attachment-file-kind";
import attachmentNumberLabel from "@/src/utils/attachment-number-label";
import type { PendingAttachment } from "../(hooks)/use-composer-attachments";
import ComposerAttachmentChip from "./composer-attachment-chip";

type Props = {
    pending: PendingAttachment[];
    onRemove: (params: { key: string }) => void;
};

/**
 * The next message's files, just above the composer rule.
 */
export default function ComposerAttachments({ pending, onRemove }: Props) {
    if (!pending.length) return null;

    /**
     * What each file that will go with the message is, so "image 2" names
     * the same file here as it will for the bot: only ready files are sent
     * (`media_ids`), so an uploading or failed one takes no number and
     * shifts none.
     */
    const kind_of = (item: PendingAttachment) =>
        item.attachment?.media_type || attachmentFileKind({ name: item.name }).media_type;
    const items = pending.filter((item) => item.status == "ready").map((item) => ({ media_type: kind_of(item) }));

    return (
        <Row className="w-full max-w-container mx-auto gap-2! flex-wrap px-3 md:px-6 pb-3">
            {pending.map((item, index, all) => (
                <ComposerAttachmentChip
                    key={item.key}
                    name={item.name}
                    status={item.status}
                    attachment={item.attachment}
                    error={item.error}
                    preview_url={item.preview_url}
                    number_label={
                        item.status == "ready"
                            ? attachmentNumberLabel({
                                  items,
                                  media_type: kind_of(item),
                                  index: all.slice(0, index).filter((it) => it.status == "ready").length,
                              })
                            : undefined
                    }
                    onRemove={() => onRemove({ key: item.key })}
                />
            ))}
        </Row>
    );
}
