import attachmentNumberLabel from "@/src/utils/attachment-number-label";
import type { MediaType } from "@/src/types";

type Params = {
    /**
     * The name the file was uploaded with.
     */
    name: string;
    /**
     * Its `media` id.
     */
    id: number | string;
    /**
     * The message's files, in the order they were attached.
     */
    items?: { media_type?: MediaType | string | null }[];
    /**
     * This file's place in `items`.
     */
    index?: number;
    media_type?: MediaType | string | null;
};

/**
 * How an upload is described to the model: its numbered place among the
 * message's files and its name and media id, e.g.
 * `image 2 of 3, attachment 3 of 5: "IMG_2042.jpg", media id 88`.
 * With no list it is just the name and id.
 *
 * The number is the words the user can see on the file itself, so "image 2"
 * in their message and "image 2" here are the same file. The id matters:
 * the picture tools (`set_picture`, `update_workspace`) take an upload by
 * media id, so a bot that can read the id can act on the image the user
 * sent instead of asking them to upload it again.
 */
export default function describeAttachment({ name, id, items, index, media_type }: Params) {
    const number = items && index != null ? attachmentNumberLabel({ items, media_type, index }) : "";

    return `${number ? `${number}: ` : ""}"${name}", media id ${id}`;
}
