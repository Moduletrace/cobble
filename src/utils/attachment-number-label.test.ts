import { describe, expect, test } from "bun:test";
import attachmentNumberLabel from "./attachment-number-label";

const items = [
    { media_type: "video" },
    { media_type: "image" },
    { media_type: "image" },
    { media_type: "image" },
    { media_type: "document" },
];

describe("attachmentNumberLabel", () => {
    test("numbers by kind and by place in the list", () => {
        expect(attachmentNumberLabel({ items, index: 0 })).toBe(
            "video 1 of 1, attachment 1 of 5",
        );
        expect(attachmentNumberLabel({ items, index: 2 })).toBe(
            "image 2 of 3, attachment 3 of 5",
        );
        expect(attachmentNumberLabel({ items, index: 4 })).toBe(
            "document 1 of 1, attachment 5 of 5",
        );
    });

    test("the overall number is left out when every file is the same kind", () => {
        const images = [{ media_type: "image" }, { media_type: "image" }, { media_type: "image" }];

        expect(attachmentNumberLabel({ items: images, index: 1 })).toBe("image 2 of 3");
    });

    test("a lone file gets no number", () => {
        expect(attachmentNumberLabel({ items: [{ media_type: "image" }], index: 0 })).toBe("");
    });

    test("an unknown kind is still numbered by its place", () => {
        expect(attachmentNumberLabel({ items, media_type: "file", index: 4 })).toBe(
            "file 5 of 1, attachment 5 of 5",
        );
    });
});
