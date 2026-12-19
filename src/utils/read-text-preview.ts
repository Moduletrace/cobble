/** Read one extra byte to distinguish an exact fit from a partial preview. */
export default async function readTextPreview({ body, max }: { body: ReadableStream<Uint8Array>; max: number }) {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let remaining = max;
    let text = "";

    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) return { text: text + decoder.decode(), truncated: false };

            text += decoder.decode(value.subarray(0, remaining), { stream: true });
            // Leave an incomplete UTF-8 character out of a partial preview.
            if (value.length > remaining) return { text, truncated: true };
            remaining -= value.length;
        }
    } finally {
        await reader.cancel().catch(() => {});
    }
}
