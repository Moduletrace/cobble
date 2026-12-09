import { describe, expect, test } from "bun:test";
import modelServesHarness from "./model-serves-harness";

const chat = {
    input_modalities: ["text"],
    output_modalities: ["text"],
    supports_tools: true,
};

describe("modelServesHarness", () => {
    test("text needs tools", () => {
        expect(modelServesHarness({ model: chat, harness: "text" })).toBe(true);
        expect(
            modelServesHarness({
                model: { ...chat, supports_tools: false },
                harness: "text",
            }),
        ).toBe(false);
    });

    test("vision needs image input", () => {
        expect(modelServesHarness({ model: chat, harness: "vision" })).toBe(
            false,
        );
        expect(
            modelServesHarness({
                model: { ...chat, input_modalities: ["text", "image"] },
                harness: "vision",
            }),
        ).toBe(true);
    });

    test("transcription takes speech-to-text models only", () => {
        expect(
            modelServesHarness({
                model: {
                    input_modalities: ["audio"],
                    output_modalities: ["transcription"],
                    supports_tools: false,
                },
                harness: "transcription",
            }),
        ).toBe(true);
        expect(
            modelServesHarness({
                model: { ...chat, input_modalities: ["text", "audio"] },
                harness: "transcription",
            }),
        ).toBe(false);
        expect(
            modelServesHarness({ model: chat, harness: "transcription" }),
        ).toBe(false);
    });

    test("speech and image need that output", () => {
        expect(
            modelServesHarness({
                model: { ...chat, output_modalities: ["speech"] },
                harness: "speech",
            }),
        ).toBe(true);
        expect(
            modelServesHarness({
                model: { ...chat, output_modalities: ["text", "audio"] },
                harness: "speech",
            }),
        ).toBe(false);
        expect(
            modelServesHarness({
                model: { ...chat, output_modalities: ["image", "text"] },
                harness: "image",
            }),
        ).toBe(true);
    });

    test("image editing takes and makes images", () => {
        expect(
            modelServesHarness({
                model: { ...chat, output_modalities: ["image"] },
                harness: "image_edit",
            }),
        ).toBe(false);
        expect(
            modelServesHarness({
                model: { ...chat, input_modalities: ["text", "image"], output_modalities: ["image"] },
                harness: "image_edit",
            }),
        ).toBe(true);
    });

    test("video generation makes videos; video editing takes them too", () => {
        const video = { ...chat, input_modalities: ["text", "image"], output_modalities: ["video"] };

        expect(modelServesHarness({ model: video, harness: "video" })).toBe(true);
        expect(modelServesHarness({ model: video, harness: "video_edit" })).toBe(false);
        expect(modelServesHarness({ model: video, harness: "image" })).toBe(false);
        expect(
            modelServesHarness({
                model: { ...video, input_modalities: ["text", "video"] },
                harness: "video_edit",
            }),
        ).toBe(true);
    });

    test("video reading takes video input and writes text, never makes video", () => {
        const maker = {
            ...chat,
            input_modalities: ["text", "video"],
            output_modalities: ["video"],
            supports_tools: false,
        };

        expect(modelServesHarness({ model: maker, harness: "video_reading" })).toBe(false);
        expect(
            modelServesHarness({
                model: { ...maker, output_modalities: ["text"] },
                harness: "video_reading",
            }),
        ).toBe(true);
        expect(
            modelServesHarness({
                model: { ...maker, output_modalities: ["text"], input_modalities: ["text", "image"] },
                harness: "video_reading",
            }),
        ).toBe(false);
    });
});
