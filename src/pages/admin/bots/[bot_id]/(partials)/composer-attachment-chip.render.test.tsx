import { expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import ComposerAttachmentChip from "./composer-attachment-chip";

test("shows the number the bot will use for the file", () => {
    const html = renderToString(
        <ComposerAttachmentChip
            name="director.jpg"
            status="ready"
            number_label="image 2 of 3, attachment 3 of 5"
            onRemove={() => {}}
        />,
    );

    expect(html).toContain("image 2 of 3, attachment 3 of 5");
    expect(html).toContain("director.jpg");
    expect(html).toContain('title="image 2 of 3, attachment 3 of 5: director.jpg"');
});

test("a lone file carries no number", () => {
    const html = renderToString(
        <ComposerAttachmentChip name="only.png" status="ready" onRemove={() => {}} />,
    );

    expect(html).not.toContain("of 1");
    expect(html).toContain('title="only.png"');
    expect(html).toContain("only.png");
});
