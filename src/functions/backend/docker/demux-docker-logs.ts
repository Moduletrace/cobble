/**
 * Docker's log stream for a container without a TTY: frames of an 8-byte
 * header (stream type, three zero bytes, a big-endian length) and that
 * many bytes. Returns the text of every frame in order; bytes that don't
 * look like frames are read as plain text (a TTY container's log).
 */
export default function demuxDockerLogs({ bytes }: { bytes: Uint8Array }) {
    const decoder = new TextDecoder();
    const parts: string[] = [];
    let offset = 0;

    while (offset + 8 <= bytes.length) {
        const kind = bytes[offset]!;

        if (kind > 2 || bytes[offset + 1] || bytes[offset + 2] || bytes[offset + 3]) {
            return decoder.decode(bytes);
        }

        const length =
            (bytes[offset + 4]! << 24) | (bytes[offset + 5]! << 16) | (bytes[offset + 6]! << 8) | bytes[offset + 7]!;

        parts.push(decoder.decode(bytes.subarray(offset + 8, offset + 8 + length)));
        offset += 8 + length;
    }

    return parts.join("") + (offset < bytes.length ? decoder.decode(bytes.subarray(offset)) : "");
}
