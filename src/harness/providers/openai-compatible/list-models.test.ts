import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import type { HarnessProviderConfig } from "../../types";

/**
 * What the provider's `/models` answers. `null` makes the body unreadable.
 * `dashscope_payload` answers the native list on a DashScope host;
 * `dashscope_fails` makes that call throw, as Token Plan's 404 would.
 */
let payload: unknown = null;
let dashscope_payload: unknown = null;
let dashscope_fails = false;

mock.module("./provider-request", () => ({
    default: async ({ path }: { path: string }) =>
        path.startsWith("/api/v1/models")
            ? dashscope_fails
                ? Promise.reject(new Error("404"))
                : { json: async () => dashscope_payload }
            : { json: async () => payload },
}));

const { default: listModels } = await import("./list-models");
const { default: HarnessError } = await import("../../harness-error");

afterAll(() => mock.restore());

const provider: HarnessProviderConfig = { kind: "custom", base_url: "http://localhost:1234", name: "Test" };
const signal = new AbortController().signal;

beforeEach(() => {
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
