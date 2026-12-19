import { expect, test } from "bun:test";
import readTextPreview from "./read-text-preview";

test("an exact fit preserves multibyte text across chunks", async () => {
    const body = new ReadableStream<Uint8Array>({
        start(controller) {
            controller.enqueue(new Uint8Array([65, 195]));
            controller.enqueue(new Uint8Array([169]));
            controller.close();
        },
    });
    expect(await readTextPreview({ body, max: 3 })).toEqual({ text: "Aé", truncated: false });
});

test("a partial preview cancels the download and omits split characters", async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
        start(controller) {
            controller.enqueue(new TextEncoder().encode("AéB"));
        },
        cancel() {
            cancelled = true;
        },
    });
    expect(await readTextPreview({ body, max: 2 })).toEqual({ text: "A", truncated: true });
    expect(cancelled).toBe(true);
});
