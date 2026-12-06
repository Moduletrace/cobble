import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import HarnessError from "../../harness-error";
import type { HarnessCandidate } from "../../types";

/**
 * Workers AI makes images only at `<account>/ai/run/<model>` (its `/ai/v1`
 * has no images route), and its models differ: FLUX.2 takes a multipart form
 * with references as `input_image_<n>`, the rest JSON; most answer a base64
 * envelope, some the bytes themselves; flux-1-schnell refuses a size.
 */
let calls: any[] = [];
let respond: (params: any) => Promise<any>;

mock.module("./provider-request", () => ({
    default: async (params: any) => {
        calls.push(params);
        return await respond(params);
    },
}));

const { default: generateImage } = await import("./generate-image");

afterAll(() => mock.restore());

const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const envelope = () =>
    new Response(JSON.stringify({ result: { image: Buffer.from(jpeg).toString("base64") }, success: true }), {
        headers: { "content-type": "application/json" },
    });
const signal = new AbortController().signal;
const candidate = (slug: string): HarnessCandidate => ({
    key: `18:${slug}`,
    provider: {
        kind: "custom",
        name: "Cloudflare",
        base_url: "https://api.cloudflare.com/client/v4/accounts/abc123/ai/v1",
    },
    model: { slug, input_modalities: ["text"], output_modalities: ["image"], supports_tools: false },
    source: "pinned",
});
const reference = `data:image/png;base64,${Buffer.from("ref-bytes").toString("base64")}`;

beforeEach(() => {
    calls = [];
    respond = async () => envelope();
});

describe("generateImage on Cloudflare Workers AI", () => {
    test("FLUX.2 posts a multipart form to the native run route", async () => {
        const out = await generateImage({
            candidate: candidate("@cf/black-forest-labs/flux-2-klein-9b"),
            prompt: "a cube",
            size: "512x768",
            references: [reference],
            signal,
        });

        expect(calls[0].base_url).toBe("https://api.cloudflare.com/client/v4/accounts/abc123/ai");
        expect(calls[0].path).toBe("/run/@cf/black-forest-labs/flux-2-klein-9b");
        expect(calls[0].json).toBeUndefined();

        const form: FormData = calls[0].form;

        expect(form.get("prompt")).toBe("a cube");
        expect(form.get("width")).toBe("512");
        expect(form.get("height")).toBe("768");
        expect(form.get("input_image_0")).toBeInstanceOf(Blob);
        expect(out.images[0]).toEqual({ data: jpeg, media_type: "image/jpeg" });
    });

    test("other models get JSON, and raw image bytes are read as they are", async () => {
        respond = async () => new Response(jpeg, { headers: { "content-type": "image/jpeg" } });

        const out = await generateImage({
            candidate: candidate("@cf/leonardo/phoenix-1.0"),
            prompt: "a cube",
            size: "1024x1024",
            signal,
        });

        expect(calls[0].json).toEqual({ prompt: "a cube", width: 1024, height: 1024 });
        expect(out.images[0]).toEqual({ data: jpeg, media_type: "image/jpeg" });
    });

    test("a model that refuses the size is asked again without it, and remembered", async () => {
        respond = async (params) => {
            if (params.json.width) {
                throw new HarnessError({
                    message:
                        "Cloudflare: AiError: Bad input: Error: Additional or unevaluated properties '/width, /height' at '/' not allowed",
                    status: 400,
                    retryable: false,
                });
            }
            return envelope();
        };

        const model = candidate("@cf/black-forest-labs/flux-1-schnell");

        await generateImage({ candidate: model, prompt: "a cube", size: "512x512", signal });
        expect(calls.map((call) => call.json)).toEqual([
            { prompt: "a cube", width: 512, height: 512 },
            { prompt: "a cube" },
        ]);

        calls = [];
        await generateImage({ candidate: model, prompt: "a cube", size: "512x512", signal });
        expect(calls.map((call) => call.json)).toEqual([{ prompt: "a cube" }]);
    });

    test("n images are n calls", async () => {
        const out = await generateImage({
            candidate: candidate("@cf/leonardo/lucid-origin"),
            prompt: "a cube",
            n: 2,
            signal,
        });

        expect(calls).toHaveLength(2);
        expect(out.images).toHaveLength(2);
    });

    test("references to a model that takes none are refused, not dropped", async () => {
        const failure = await generateImage({
            candidate: candidate("@cf/leonardo/lucid-origin"),
            prompt: "a cube",
            references: [reference],
            signal,
        }).catch((error) => error);

        expect(failure).toBeInstanceOf(HarnessError);
        expect(failure.retryable).toBe(false);
        expect(calls).toHaveLength(0);
    });

    test("an answer with no image is a retryable failure", async () => {
        respond = async () => new Response(JSON.stringify({ result: {} }), { headers: { "content-type": "application/json" } });

        const failure = await generateImage({
            candidate: candidate("@cf/leonardo/lucid-origin"),
            prompt: "a cube",
            signal,
        }).catch((error) => error);

        expect(failure).toBeInstanceOf(HarnessError);
        expect(failure.retryable).toBe(true);
    });
});
