import { describe, expect, test } from "bun:test";
import cloudflareAiRoot from "./cloudflare-ai-hosts";
import cloudflareModelToCatalog from "./cloudflare-model-to-catalog";

describe("cloudflareAiRoot", () => {
    test("the OpenAI-compatible base maps to the account's ai root", () => {
        expect(
            cloudflareAiRoot({ base_url: "https://api.cloudflare.com/client/v4/accounts/abc123/ai/v1" }),
        ).toBe("https://api.cloudflare.com/client/v4/accounts/abc123/ai");
        expect(
            cloudflareAiRoot({ base_url: "https://api.cloudflare.com/client/v4/accounts/abc123/ai/v1/" }),
        ).toBe("https://api.cloudflare.com/client/v4/accounts/abc123/ai");
    });

    test("other hosts and paths are not Cloudflare's AI API", () => {
        expect(cloudflareAiRoot({ base_url: "https://openrouter.ai/api/v1" })).toBeNull();
        expect(cloudflareAiRoot({ base_url: "https://api.cloudflare.com/client/v4/zones" })).toBeNull();
        expect(cloudflareAiRoot({ base_url: "not a url" })).toBeNull();
        expect(cloudflareAiRoot({ base_url: null })).toBeNull();
    });
});

describe("cloudflareModelToCatalog", () => {
    test("a chat model takes its context window and function calling from its properties", () => {
        const model = cloudflareModelToCatalog({
            model: {
                name: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
                task: { name: "Text Generation" },
                properties: [
                    { property_id: "context_window", value: "24000" },
                    { property_id: "function_calling", value: "true" },
                ],
            },
        });

        expect(model).toMatchObject({
            slug: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
            output_modalities: ["text"],
            supports_tools: true,
            context_length: 24000,
        });
    });

    test("a chat model without function calling gets no tools", () => {
        const model = cloudflareModelToCatalog({
            model: { name: "@cf/qwen/qwq-32b", task: { name: "Text Generation" } },
        });

        expect(model?.supports_tools).toBe(false);
    });

    test("the task decides the modality, not the id", () => {
        expect(
            cloudflareModelToCatalog({
                model: { name: "@cf/deepgram/nova-3", task: { name: "Automatic Speech Recognition" } },
            })?.output_modalities,
        ).toEqual(["transcription"]);
        expect(
            cloudflareModelToCatalog({
                model: { name: "@cf/baai/bge-m3", task: { name: "Text Embeddings" } },
            })?.output_modalities,
        ).toEqual(["embeddings"]);
    });

    test("tasks no harness calls are left out", () => {
        expect(
            cloudflareModelToCatalog({
                model: { name: "@cf/meta/m2m100-1.2b", task: { name: "Translation" } },
            }),
        ).toBeNull();
    });

    test("only the multipart FLUX.2 image models take reference images", () => {
        expect(
            cloudflareModelToCatalog({
                model: { name: "@cf/black-forest-labs/flux-2-klein-9b", task: { name: "Text-to-Image" } },
            })?.input_modalities,
        ).toEqual(["text", "image"]);
        expect(
            cloudflareModelToCatalog({
                model: { name: "@cf/leonardo/lucid-origin", task: { name: "Text-to-Image" } },
            })?.input_modalities,
        ).toEqual(["text"]);
        expect(
            cloudflareModelToCatalog({
                model: { name: "@cf/black-forest-labs/flux-1-schnell", task: { name: "Text-to-Image" } },
            })?.input_modalities,
        ).toEqual(["text"]);
    });
});

test("Cloudflare video tasks distinguish generation from editing", () => {
    for (const task of ["Text-to-Video", "Image-to-Video", "Video-to-Video"]) {
        const row = cloudflareModelToCatalog({ model: { name: "unknown", task: { name: task } } });
        expect(row?.output_modalities).toEqual(["video"]);
        expect(row?.input_modalities.includes("video")).toBe(task === "Video-to-Video");
    }
});
