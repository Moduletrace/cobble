import { describe, expect, test } from "bun:test";
import describeAttachment from "./describe-attachment";

describe("describeAttachment", () => {
    test("names the upload and its media id, so a tool can be given it", () => {
        expect(describeAttachment({ name: "summit-logo.png", id: 42 })).toBe(
            `"summit-logo.png", media id 42`,
        );
    });

    test("takes the id as text as well as a number", () => {
        expect(describeAttachment({ name: "logo.svg", id: "7" })).toBe(`"logo.svg", media id 7`);
    });

    test("puts the file's numbered place before its name", () => {
        const items = [
            { media_type: "video" },
            { media_type: "image" },
            { media_type: "image" },
            { media_type: "image" },
            { media_type: "document" },
        ];

        expect(
            describeAttachment({ name: "IMG_2042.jpg", id: 88, items, index: 2, media_type: "image" }),
        ).toBe(`image 2 of 3, attachment 3 of 5: "IMG_2042.jpg", media id 88`);
    });

    test("a lone file has no number to give", () => {
        expect(
            describeAttachment({
                name: "logo.png",
                id: 9,
                items: [{ media_type: "image" }],
                index: 0,
                media_type: "image",
            }),
        ).toBe(`"logo.png", media id 9`);
    });
});
