import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import type { HarnessProviderConfig } from "../../types";

/**
 * What the provider's `/models` answers. `null` makes the body unreadable.
 * `dashscope_payload` answers the native list on a DashScope host;
 * `dashscope_fails` makes that call throw, as Token Plan's 404 would.
 */
let payload: unknown = null;
const pages = new Map<string, unknown>();
let dashscope_payload: unknown = null;
let dashscope_fails = false;

mock.module("./provider-request", () => ({
    default: async ({ path }: { path: string }) =>
        path.startsWith("/api/v1/models")
            ? dashscope_fails
                ? Promise.reject(new Error("404"))
                : { json: async () => pages.get(path) ?? dashscope_payload }
            : { json: async () => pages.get(path) ?? payload },
}));

const { default: listModels } = await import("./list-models");
const { default: HarnessError } = await import("../../harness-error");

afterAll(() => mock.restore());

const provider: HarnessProviderConfig = { kind: "custom", base_url: "http://localhost:1234", name: "Test" };
const signal = new AbortController().signal;

beforeEach(() => {
    pages.clear();
    payload = null;
    dashscope_payload = null;
    dashscope_fails = false;
});

describe("listModels empty and unreadable lists (M1)", () => {
    test("a 200 with an empty object is a failed sync, not an empty catalog", async () => {
        payload = {};
        await expect(listModels({ provider, signal })).rejects.toThrow("empty model list");
    });

    test("a 200 with data: [] is a failed sync too", async () => {
        payload = { data: [] };
        await expect(listModels({ provider, signal })).rejects.toThrow("empty model list");
    });

    test("the empty-list failure is retryable (a later sync may recover)", async () => {
        payload = { data: [] };
        const error = await listModels({ provider, signal }).catch((e: unknown) => e);
        expect(error).toBeInstanceOf(HarnessError);
        expect((error as InstanceType<typeof HarnessError>).retryable).toBe(true);
    });

    test("an unreadable body is a failed sync", async () => {
        pages.clear();
    payload = null;
        await expect(listModels({ provider, signal })).rejects.toThrow("unreadable model list");
    });

    test("a real list still comes through", async () => {
        payload = { data: [{ id: "alpha" }, { id: "beta" }] };
        const models = await listModels({ provider, signal });
        expect(models.map((model) => model.slug)).toEqual(["alpha", "beta"]);
    });

    test("OpenRouter's empty list is a failed sync as well", async () => {
        payload = { data: [] };
        await expect(
            listModels({ provider: { ...provider, kind: "openrouter" }, signal }),
        ).rejects.toThrow("empty model list");
    });
});

describe("listModels DashScope enrichment", () => {
    const dashscope_provider: HarnessProviderConfig = {
        kind: "custom",
        base_url:
            "https://ws-example.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1",
        name: "Alibaba Cloud",
    };

    const happywan = {
        model: "happywan",
        name: "HappyWan",
        capabilities: ["VG"],
        features: ["video-edit"],
        inference_metadata: {
            request_modality: ["Text", "Image", "Audio", "Video"],
            response_modality: ["Video"],
        },
    };

    test("declared modalities replace the slug guess", async () => {
        payload = { data: [{ id: "happywan" }] };
        dashscope_payload = { output: { models: [happywan] } };

        const models = await listModels({ provider: dashscope_provider, signal });

        expect(models).toHaveLength(1);
        expect(models[0]?.input_modalities).toEqual([
            "text",
            "image",
            "audio",
            "video",
        ]);
        expect(models[0]?.output_modalities).toEqual(["video"]);
        expect(models[0]?.supports_tools).toEqual(false);
    });

    test("a broken second native page fails sync before dropping native-only ids", async () => {
        payload = { data: ["alpha"] };
        pages.set("/api/v1/models?page_no=1&page_size=100", {
            output: { models: Array(100).fill(happywan) },
        });
        await expect(listModels({ provider: dashscope_provider, signal })).rejects.toThrow("Incomplete");
    });

    test("a model missing from the native list keeps its slug guess", async () => {
        payload = { data: [{ id: "happywan" }, { id: "wan2.7-image-pro" }] };
        dashscope_payload = { output: { models: [happywan] } };

        const models = await listModels({ provider: dashscope_provider, signal });
        const image = models.find((model) => model.slug == "wan2.7-image-pro");

        expect(image?.output_modalities).toEqual(["image"]);
    });

    test("a native list that fails (Token Plan 404) keeps the slug guess", async () => {
        payload = { data: [{ id: "happywan" }] };
        dashscope_fails = true;

        const models = await listModels({ provider: dashscope_provider, signal });

        expect(models[0]?.output_modalities).toEqual(["video"]);
    });

    test("a host that is not DashScope never fetched the native list", async () => {
        payload = { data: [{ id: "alpha" }] };
        dashscope_payload = { output: { models: [happywan] } };

        const models = await listModels({ provider, signal });

        expect(models[0]?.slug).toEqual("alpha");
        expect(models[0]?.output_modalities).toEqual(["text"]);
    });
});

describe("compatible catalogs", () => {
    const plan = {
        ...provider,
        base_url: "https://token-plan.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1",
    };

    test("supplements Singapore Token Plan video ids only on that plan", async () => {
        payload = { data: ["happywan", "wan3.0-video"] };
        dashscope_fails = true;
        const models = await listModels({ provider: plan, signal });
        expect(models.map((row) => row.slug)).toEqual([
            "happywan", "wan3.0-video", "happyhorse-1.1-t2v",
            "happyhorse-1.1-i2v", "happyhorse-1.1-r2v",
        ]);
        expect(models.every((row) => row.output_modalities.includes("video"))).toBe(true);
        expect(models[2]?.input_modalities).toEqual(["text"]);
        expect(models[3]?.input_modalities).toEqual(["text", "image"]);
        expect(await listModels({ provider, signal })).toHaveLength(2);
        payload = { data: ["qwen4-max"] };
        expect(await listModels({ provider: plan, signal })).toHaveLength(1);
    });

    test("keeps native-only models and gives the native list priority", async () => {
        payload = { data: ["happywan"] };
        dashscope_payload = { output: { models: [
            { model: "happywan" },
            { model: "unfamiliar", inference_metadata: { response_modality: ["Video"] } },
        ] } };
        const models = await listModels({ provider: plan, signal });
        expect(models.map((model) => model.slug)).toEqual(["happywan", "unfamiliar"]);
        expect(models[1]?.output_modalities).toEqual(["video"]);
    });

    test("reads gateway tasks, tool support and modalities before guessing", async () => {
        payload = { data: [
            { id: "unknown", modalities: { input: ["Text", "Video"], output: ["Video"] } },
            { id: "wan", architecture: { output_modalities: ["image"] } },
            { id: "vector", type: "embedding", modalities: { output: ["text"] } },
            { id: "reader", type: "language", tags: ["vision"], input_modalities: ["image", "text"] },
            { id: "dictation", type: "transcription", output_modalities: ["text"] },
        ] };
        const models = await listModels({ provider, signal });
        expect(models.map((model) => model.output_modalities)).toEqual([
            ["video"], ["image"], ["embeddings"], ["text"], ["transcription"],
        ]);
        expect(models[0]?.input_modalities).toEqual(["text", "video"]);
        expect(models.every((model) => !model.supports_tools)).toBe(true);
    });

    test("follows encoded cursors and merges duplicate ids", async () => {
        payload = { data: ["a/b"], has_more: true };
        pages.set("/models?after=a%2Fb", { data: ["a/b", "b"], nextPageToken: "c+" });
        pages.set("/models?pageToken=c%2B", { models: ["c"] });
        const models = await listModels({ provider, signal });
        expect(models.map((model) => model.slug)).toEqual(["a/b", "b", "c"]);
    });

    test("rejects repeated cursors and lists without valid ids", async () => {
        payload = { data: ["a"], has_more: true };
        await expect(listModels({ provider, signal })).rejects.toThrow("incomplete");
        payload = { data: [null, {}, " "] };
        await expect(listModels({ provider, signal })).rejects.toThrow("empty");
    });
});
