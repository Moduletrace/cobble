import { describe, expect, test } from "bun:test";
import demuxDockerLogs from "./demux-docker-logs";

function frame(kind: number, text: string) {
    const body = new TextEncoder().encode(text);
    const head = new Uint8Array([kind, 0, 0, 0, 0, 0, 0, 0]);

    new DataView(head.buffer).setUint32(4, body.length);

    return [...head, ...body];
}

describe("demuxDockerLogs", () => {
    test("joins stdout and stderr frames in order", () => {
        const bytes = new Uint8Array([...frame(1, "ready\n"), ...frame(2, "warn\n")]);

        expect(demuxDockerLogs({ bytes })).toBe("ready\nwarn\n");
    });

    test("reads a TTY log as plain text", () => {
        expect(demuxDockerLogs({ bytes: new TextEncoder().encode("hello world\n") })).toBe("hello world\n");
    });
});
