import { afterAll, describe, expect, mock, test } from "bun:test";
import { AppData } from "@/src/data/app-data";
import type { ComputerApi } from "./computer-fetch";

/**
 * A docker computer still running an older agent answers the streamed
 * write route with 404. The upload falls back to the buffered route that
 * agent has, and refuses files over what that route's body can carry
 * with a rebuild message instead of buffering them unboundedly.
 */
let upstream_status = 200;
let requested = "";
let buffered_writes: Array<{ path: string; bytes: number }> = [];

// Bun's mock.restore() leaves module replacements installed. Capture both
// functions before mocking so subsequent suites can use their real servers.
const realFetch = (await import("./computer-fetch")).default;
const realWrite = (await import("./write-computer-file")).default;

mock.module("./computer-fetch", () => ({
    default: async ({ path }: { path: string }) => {
        requested = path;

        return new Response(JSON.stringify({ size: 4 }), { status: upstream_status });
    },
}));

mock.module("./write-computer-file", () => ({
    default: async ({ path, content }: { path: string; content: Buffer }) => {
        buffered_writes.push({ path, bytes: content.length });

        return { ok: true, size: content.length };
    },
}));

afterAll(() => {
    mock.restore();
    mock.module("./computer-fetch", () => ({ default: realFetch }));
    mock.module("./write-computer-file", () => ({ default: realWrite }));
});

const computer = { connection: "docker", base_url: "http://agent", token: "t" } as ComputerApi;
const stream_of = ({ bytes }: { bytes: string }) => () => new Response(bytes).body!;

async function upload({ size, bytes }: { size: number; bytes: string }) {
    const { default: uploadComputerFile } = await import("./upload-computer-file");

    return uploadComputerFile({ computer, path: "/home/cb-1/f.mp4", content: stream_of({ bytes }), size });
}

describe("uploadComputerFile", () => {
    test("a current agent takes the streamed write", async () => {
        upstream_status = 200;
        buffered_writes = [];

        const result = await upload({ size: 4, bytes: "data" });

        expect(result).toEqual({ ok: true, size: 4 });
        expect(buffered_writes).toEqual([]);
    });

    test("the file's permissions are always sent, readable by default", async () => {
        upstream_status = 200;

        await upload({ size: 4, bytes: "data" });

        expect(new URL(requested, "http://agent").searchParams.get("mode")).toBe(String(0o644));
    });

    test("an older agent without the route gets the buffered fallback", async () => {
        upstream_status = 404;
        buffered_writes = [];

        const result = await upload({ size: 4, bytes: "data" });

        expect(result).toEqual({ ok: true, size: 4 });
        expect(buffered_writes).toEqual([{ path: "/home/cb-1/f.mp4", bytes: 4 }]);
    });

    test("a file over the old route's reach is refused with a rebuild message", async () => {
        upstream_status = 404;
        buffered_writes = [];

        await expect(upload({ size: AppData.ComputerBufferedWriteMaxBytes + 1, bytes: "data" })).rejects.toThrow(
            "older agent without streamed writes",
        );
        expect(buffered_writes).toEqual([]);
    });

    test("a named size under the cap whose bytes run over it is refused too", async () => {
        upstream_status = 404;
        buffered_writes = [];

        await expect(
            upload({ size: 4, bytes: "x".repeat(AppData.ComputerBufferedWriteMaxBytes + 1) }),
        ).rejects.toThrow("older agent without streamed writes");
        expect(buffered_writes).toEqual([]);
    });

    test("another refusal still throws the agent's error", async () => {
        upstream_status = 403;
        buffered_writes = [];

        await expect(upload({ size: 4, bytes: "data" })).rejects.toThrow("The computer refused to write");
        expect(buffered_writes).toEqual([]);
    });
});
