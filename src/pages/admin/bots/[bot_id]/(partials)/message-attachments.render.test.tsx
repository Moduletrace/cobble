import { expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import type { BotMessageAttachment, FilePreviewItem } from "@/src/types";
import { SessionGalleryContext } from "../(data)/session-gallery-context";
import MessageAttachments from "./message-attachments";

const attached: BotMessageAttachment = {
    id: 40,
    name: "made.png",
    media_type: "image",
    url: "/media/40",
    thumbnail_url: "/media/40/thumbnail",
};

function render({ attachments, session_gallery = null }: { attachments?: BotMessageAttachment[]; session_gallery?: FilePreviewItem[] | null }) {
    return renderToString(
        <SessionGalleryContext.Provider value={session_gallery}>
            <MessageAttachments attachments={attachments} />
        </SessionGalleryContext.Provider>,
    );
}

test("shows a user's attached image as a thumbnail opening its preview", () => {
    const html = render({ attachments: [attached] });

    expect(html).toContain("<img");
    expect(html).toContain('src="/media/40/thumbnail"');
    expect(html).toContain('href="/media/40"');
    expect(html).toContain('title="made.png"');
});

test("shows a user's attached video as a muted autoplay tile opening its preview, not a chip", () => {
    const html = render({
        attachments: [{ id: 60, name: "clip.mp4", media_type: "video", url: "/media/60" }],
    });

    expect(html).toContain("<video");
    expect(html).toContain('src="/media/60"');
    expect(html).toContain('title="clip.mp4"');
    expect(html).toContain('href="/media/60"');
    expect(html).toContain("autoPlay");
    expect(html).not.toContain("controls");
});

test("renders nothing without attachments", () => {
    expect(render({ attachments: [] })).toBe("");
    expect(render({})).toBe("");
});

test("several files show no number captions", () => {
    const html = render({
        attachments: [
            { id: 60, name: "clip.mp4", media_type: "video", url: "/media/60" },
            { id: 40, name: "ceo.png", media_type: "image", url: "/media/40", thumbnail_url: "/media/40/thumbnail" },
            { id: 41, name: "director.png", media_type: "image", url: "/media/41", thumbnail_url: "/media/41/thumbnail" },
            { id: 42, name: "notes.pdf", media_type: "document", url: "/media/42" },
        ],
    });

    expect(html).not.toContain("image 1 of");
    expect(html).not.toContain("attachment 1 of");
});

test("an image and a video share the same tile height, the video wider", () => {
    const html = render({
        attachments: [
            { id: 60, name: "clip.mp4", media_type: "video", url: "/media/60" },
            { id: 40, name: "ceo.png", media_type: "image", url: "/media/40", thumbnail_url: "/media/40/thumbnail" },
        ],
    });

    expect(html.match(/h-32 w-32/g)?.length).toBe(1);
    expect(html.match(/h-32 w-48/g)?.length).toBe(1);
});

test("with the conversation's gallery provided it still shows its thumbnails", () => {
    const html = render({ attachments: [attached], session_gallery: [{ name: "other.png", url: "/media/77" }] });

    expect(html).toContain('src="/media/40/thumbnail"');
});
