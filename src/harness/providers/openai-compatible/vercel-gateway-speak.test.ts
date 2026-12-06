import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import HarnessError from "../../harness-error";
import type { HarnessCandidate } from "../../types";

let payload: unknown = null;
let request: any = null;

mock.module("./provider-request", () => ({
    default: async (args: any) => {
        request = args;

        return { json: async () => payload, body: null, headers: new Headers() };
    },
}));

const { default: speak } = await import("./speak");

const candidate = {
    key: "speech:tts",
    provider: { kind: "custom", base_url: "https://ai-gateway.vercel.sh/v1", name: "Vercel" },
    model: { slug: "openai/tts-1" },
    source: "pinned",
} as unknown as HarnessCandidate;

const signal = new AbortController().signal;

afterAll(() => mock.restore());
beforeEach(() => {
    payload = null;
    request = null;
});

describe("speak on Vercel AI Gateway", () => {
    test("asks the gateway's own route and streams the base64 audio it answers", async () => {
        payload = { audio: Buffer.from([1, 2, 3]).toString("base64"), warnings: [] };

        const result = await speak({ candidate, text: "hi", voice: "alloy", signal });

        expect(request.base_url).toBe("https://ai-gateway.vercel.sh");
        expect(request.path).toBe("/v4/ai/speech-model");
        expect(request.headers["ai-model-id"]).toBe("openai/tts-1");
        expect(request.headers["ai-speech-model-specification-version"]).toBe("4");
        expect(request.json).toEqual({ text: "hi", voice: "alloy", outputFormat: "mp3" });
        expect(result.media_type).toBe("audio/mpeg");
        expect([...new Uint8Array(await new Response(result.stream).arrayBuffer())]).toEqual([1, 2, 3]);
    });

    test("an answer with no audio is a retryable failure", async () => {
        payload = { warnings: [] };

        const error = await speak({ candidate, text: "hi", signal }).catch((thrown: unknown) => thrown);

        expect(error).toBeInstanceOf(HarnessError);
        expect(error).toMatchObject({ retryable: true });
    });
});
