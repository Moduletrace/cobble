import type { MediaType } from "@/src/types";

type Item = {
    media_type?: MediaType | string | null;
};

type Params = {
    items: Item[];
    media_type?: MediaType | string | null;
    /**
     * The item's position in the list, as `items.map` gives it.
     */
    index: number;
};

/**
 * The words a user and the bot share for one file in a list, by kind and by
 * place in the list: the second of three images is `image 2 of 3`, and five
 * files in all adds `, attachment 4 of 5`. With only one file there is no
 * number to give, so it comes back empty and callers say nothing extra.
 */
export default function attachmentNumberLabel({ items, media_type, index }: Params): string {
    if (items.length <= 1) return "";

    const kind = (media_type || items[index]?.media_type || "file").toLowerCase();
    const before = items.slice(0, index).filter((it) => (it.media_type || "").toLowerCase() == kind).length;
    const of_kind = items.filter((it) => (it.media_type || "").toLowerCase() == kind).length;

    return (
        `${kind} ${of_kind ? before + 1 : index + 1} of ${Math.max(of_kind, 1)}` +
        (items.length > of_kind ? `, attachment ${index + 1} of ${items.length}` : "")
    );
}
