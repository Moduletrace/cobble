import Span from "@moduletrace/twui/layout/Span";
import type { MediaType } from "@/src/types";
import FilePreviewLink from "@/src/components/general/file-preview-link";
import useBotMediaFile from "../(hooks)/use-bot-media-file";
import AttachmentIcon from "./attachment-icon";

type Props = {
    media_id: number;
};

/**
 * A file the user attached to a message and pointed at with a `[media:]`
 * pill: the saved copy it was put in the bot's files as, opening the same
 * preview a `[file:]` chip opens. One the viewer can't reach, or whose
 * copy no longer exists, shows as its id.
 */
export default function MediaRefChip({ media_id }: Props) {
    const file = useBotMediaFile({ media_id });

    if (!file) {
        return <Span className="font-bold">{`media ${media_id}`}</Span>;
    }

    return (
        <FilePreviewLink
            name={file.name}
            url={file.url}
            media_type={file.media_type}
            size={file.size}
            full_path={file.full_path}
            className="inline-flex h-6 max-w-full gap-1.5 items-center px-1.5 align-middle rounded-default-xs border-0 bg-sunken text-[13px] font-bold leading-4 text-ink hover:opacity-80"
        >
            <AttachmentIcon media_type={file.media_type as MediaType} />
            <Span className="truncate">{file.name}</Span>
        </FilePreviewLink>
    );
}
