import type { FilePreviewItem } from "@/src/types";
import filePreviewKind from "./file-preview-kind";

/**
 * The pictures and videos in a list of files, in the list's order: what
 * the preview steps through with Previous and Next. Files without a URL
 * are left out, and so is every other kind.
 */
export default function imagePreviewGallery({ items }: { items: FilePreviewItem[] }): FilePreviewItem[] {
    return items.filter((item) => {
        if (!item.url) return false;

        const kind = filePreviewKind({ name: item.name, media_type: item.media_type });

        return kind == "image" || kind == "video";
    });
}
