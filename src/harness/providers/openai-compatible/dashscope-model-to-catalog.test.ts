import { describe, expect, test } from "bun:test";
import dashscopeModelToCatalog from "./dashscope-model-to-catalog";

describe("dashscopeModelToCatalog", () => {
    test("happywan: provider-declared modalities, video out, no tools", () => {
        const catalog = dashscopeModelToCatalog({
            model: {
                model: "happywan",
                name: "HappyWan",
                capabilities: ["VG"],
                features: ["video-edit"],
                inference_metadata: {
                    request_modality: ["Text", "Image", "Audio", "Video"],
                    response_modality: ["Video"],
                },
                model_info: { context_window: null },
            },
        });

        expect(catalog?.slug).toEqual("happywan");
        expect(catalog?.name).toEqual("HappyWan");
        expect(catalog?.input_modalities).toEqual([
            "text",
            "image",
            "audio",
            "video",
        ]);
        expect(catalog?.output_modalities).toEqual(["video"]);
        expect(catalog?.supports_tools).toEqual(false);
    });

    test("happyhorse t2v: declared text in, video out", () => {
        const catalog = dashscopeModelToCatalog({
            model: {
                model: "happyhorse-1.1-t2v",
                capabilities: ["VG"],
                inference_metadata: {
                    request_modality: ["Text"],
                    response_modality: ["Video"],
                },
            },
        });

        expect(catalog?.input_modalities).toEqual(["text"]);
        expect(catalog?.output_modalities).toEqual(["video"]);
    });

    test("a text model with function-calling supports tools and keeps its window", () => {
        const catalog = dashscopeModelToCatalog({
            model: {
                model: "qwen4-max",
                name: "Qwen4-Max",
                capabilities: ["TG", "Reasoning"],
                features: ["function-calling"],
                inference_metadata: {
                    request_modality: ["Text"],
                    response_modality: ["Text"],
                },
                model_info: { context_window: 262144 },
            },
        });

        expect(catalog?.input_modalities).toEqual(["text"]);
        expect(catalog?.output_modalities).toEqual(["text"]);
        expect(catalog?.supports_tools).toEqual(true);
        expect(catalog?.context_length).toEqual(262144);
    });

    test("a text model without the feature does not claim tools", () => {
        const catalog = dashscopeModelToCatalog({
            model: {
                model: "some-chat-model",
                capabilities: ["TG"],
                features: [],
                inference_metadata: {
                    request_modality: ["Text"],
                    response_modality: ["Text"],
                },
            },
        });

        expect(catalog?.supports_tools).toEqual(false);
    });

    test("an embedding model (TR) makes embeddings even though it declares text out", () => {
        const catalog = dashscopeModelToCatalog({
            model: {
                model: "text-embedding-v4",
                capabilities: ["TR"],
                inference_metadata: {
                    request_modality: ["Text"],
                    response_modality: ["Text"],
                },
            },
        });

        expect(catalog?.output_modalities).toEqual(["embeddings"]);
        expect(catalog?.supports_tools).toEqual(false);
    });

    test("a multimodal embedding model (ME) is not read as a chat model", () => {
        const catalog = dashscopeModelToCatalog({
            model: {
                model: "tongyi-embedding-vision-flash",
                capabilities: ["ME"],
                features: ["function-calling"],
                inference_metadata: {
                    request_modality: ["Text", "Image", "Video"],
                    response_modality: [],
                },
            },
        });

        expect(catalog?.output_modalities).toEqual(["embeddings"]);
        expect(catalog?.supports_tools).toEqual(false);
    });

    test("an ASR model transcribes even though it declares text out", () => {
        const catalog = dashscopeModelToCatalog({
            model: {
                model: "qwen3-asr-flash",
                capabilities: ["ASR"],
                inference_metadata: {
                    request_modality: ["Audio"],
                    response_modality: ["Text"],
                },
            },
        });

        expect(catalog?.input_modalities).toEqual(["audio"]);
        expect(catalog?.output_modalities).toEqual(["transcription"]);
    });

    test("a TTS model speaks: audio out without text out is speech", () => {
        const catalog = dashscopeModelToCatalog({
            model: {
                model: "qwen3-tts-flash",
                capabilities: ["TTS"],
                inference_metadata: {
                    request_modality: ["Text"],
                    response_modality: ["Audio"],
                },
            },
        });

        expect(catalog?.input_modalities).toEqual(["text"]);
        expect(catalog?.output_modalities).toEqual(["speech"]);
        expect(catalog?.supports_tools).toEqual(false);
    });

    test("a voice-enrollment model is neither speech nor text", () => {
        const catalog = dashscopeModelToCatalog({
            model: {
                model: "qwen-voice-enrollment",
                capabilities: ["TTS"],
                inference_metadata: {
                    request_modality: ["Audio"],
                    response_modality: ["Text"],
                },
            },
        });

        expect(catalog?.output_modalities).toEqual(["text"]);
        expect(catalog?.supports_tools).toEqual(false);
    });

    test("missing metadata falls back to the slug guess", () => {
        const catalog = dashscopeModelToCatalog({
            model: { model: "wan2.7-image-pro", capabilities: ["IG"] },
        });

        expect(catalog?.output_modalities).toEqual(["image"]);
    });

    test("a row with no id is not a catalog entry", () => {
        expect(dashscopeModelToCatalog({ model: {} })).toEqual(null);
        expect(dashscopeModelToCatalog({ model: { model: "  " } })).toEqual(
            null,
        );
    });
});
