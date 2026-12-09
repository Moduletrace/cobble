import { expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import ComposerAttachments from "./composer-attachments";
import type { PendingAttachment } from "../(hooks)/use-composer-attachments";

test("numbers only the ready files, in the order they are sent", () => {
    const pending: PendingAttachment[] = [
        { key: "a", name: "ceo.png", status: "ready", attachment: { id: 81, name: "ceo.png", media_type: "image", url: "/media/81" } },
        { key: "b", name: "broken.png", status: "failed", error: "Upload failed" },
        { key: "c", name: "director.jpg", status: "ready", attachment: { id: 83, name: "director.jpg", media_type: "image", url: "/media/83" } },
        { key: "d", name: "janitor.jpg", status: "ready", attachment: { id: 84, name: "janitor.jpg", media_type: "image", url: "/media/84" } },
        { key: "e", name: "onboarding.md", status: "ready", attachment: { id: 85, name: "onboarding.md", media_type: "document", url: "/media/85" } },
    ];

    const html = renderToString(<ComposerAttachments pending={pending} onRemove={() => {}} />);

    expect(html).toContain("image 1 of 3, attachment 1 of 4");
    expect(html).toContain("image 2 of 3, attachment 2 of 4");
    expect(html).toContain("image 3 of 3, attachment 3 of 4");
    expect(html).toContain("document 1 of 1, attachment 4 of 4");
    expect(html).toContain("broken.png");
    expect(html).not.toContain("attachment 5");
    expect(html).not.toContain("image 2 of 4");
});
