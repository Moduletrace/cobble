import { beforeEach, describe, expect, test } from "bun:test";
import sharp from "sharp";
import { AppData } from "@/src/data/app-data";
import { MediaReadNote } from "@/src/data/harness-prompts";
import createReadingCache from "../media/create-reading-cache";
import MediaReadings from "../media/media-readings";
import type { HarnessMessage } from "../types";
import prepareMessagesForModel from "./prepare-messages-for-model";

const messages: HarnessMessage[] = [
    { role: "system", content: "You are a bot." },
    {
        role: "user",
        content: [
            { type: "text", text: "What's this?" },
            { type: "image", url: "data:image/png;base64,AAAA", name: "a.png" },
            { type: "audio", data: "AAAA", format: "mp3" },
        ],
    },
];

const signal = new AbortController().signal;

describe("prepareMessagesForModel", () => {
    // Readings are kept across runs in one process-wide cache, so a test that
    // expects an image to be read must start without another test's reading.
    beforeEach(() => MediaReadings.clear());

    test("keeps media the model can take", async () => {
        const fitted = await prepareMessagesForModel({
            messages,
            model: { input_modalities: ["text", "image", "audio"] },
            sees_images: true,
            cache: new Map(),
            signal,
            read_image: async () => {
                throw new Error("should not read");
            },
        });

        expect(fitted).toEqual(messages);
    });

    test("sends a seeing model a large image at the cap, resized once a run", async () => {
        const data = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: "#334455" } })
            .png()
            .toBuffer();
        const cache = new Map<string, string>();
        const run = () =>
            prepareMessagesForModel({
                messages: [
                    { role: "user", content: [{ type: "image", url: `data:image/png;base64,${data.toString("base64")}` }] },
                ],
                model: { input_modalities: ["text", "image"] },
                sees_images: true,
                cache,
                signal,
            });
        const [first, second] = [await run(), await run()];
        const part = (first[0] as { content: { url: string }[] }).content[0]!;
        const sent = await sharp(Buffer.from(part.url.split(",")[1]!, "base64")).metadata();

        expect(sent.width).toBe(AppData.HarnessSeenImageMaxSide);
        expect(second).toEqual(first);
        expect(cache.size).toBe(1);
    });

    test("reads media the model can't take, once, and notes it", async () => {
        const cache = new Map<string, string>();
        let reads = 0;
        const run = () =>
            prepareMessagesForModel({
                messages,
                model: { input_modalities: ["text"] },
                cache,
                signal,
                read_image: async () => {
                    reads++;
                    return "A red square.";
                },
                transcribe: async () => "hello there",
            });

        const fitted = await run();
        await run();

        expect(reads).toBe(1);
        expect(fitted[0]).toEqual({
            role: "system",
            content: `You are a bot.\n\n${MediaReadNote}`,
        });
        expect(fitted[1]).toEqual({
            role: "user",
            content: [
                { type: "text", text: "What's this?" },
                { type: "text", text: `[Image "a.png": A red square.]` },
                { type: "text", text: "[Audio, transcribed: hello there]" },
            ],
        });
    });

    test("says when a part can't be read instead of failing", async () => {
        const fitted = await prepareMessagesForModel({
            messages: [messages[1]!],
            model: { input_modalities: ["text", "audio"] },
            cache: new Map(),
            signal,
            read_image: async () => {
                throw new Error("No media reading model is set up.");
            },
        });

        expect(fitted[0]).toMatchObject({
            content: [
                {},
                {
                    type: "text",
                    text: `[Image "a.png": couldn't be read. No media reading model is set up.]`,
                },
                { type: "audio" },
            ],
        });
    });

    test("reads a tool image with its focus and redacts the reading", async () => {
        const asked: (string | undefined)[] = [];
        const fitted = await prepareMessagesForModel({
            messages: [
                {
                    role: "user",
                    content: [
                        {
                            type: "image",
                            url: "data:image/png;base64,BBBB",
                            focus: "the buttons",
                            redact: (text) => text.replaceAll("hunter2", "[secret]"),
                            from_tool: true,
                        },
                    ],
                },
            ],
            model: { input_modalities: ["text"] },
            cache: new Map(),
            signal,
            read_image: async ({ focus }) => {
                asked.push(focus);
                return "A login form filled with hunter2.";
            },
        });

        expect(asked).toEqual(["the buttons"]);
        expect(fitted[0]).toEqual({
            role: "user",
            content: [{ type: "text", text: "[Image: A login form filled with [secret].]" }],
        });
    });

    test("gives a tool image as it is to a model that sees", async () => {
        const image = {
            type: "image" as const,
            url: "data:image/png;base64,BBBB",
            focus: "the buttons",
            from_tool: true,
        };
        const fitted = await prepareMessagesForModel({
            messages: [{ role: "user", content: [image] }],
            model: { input_modalities: ["text", "image"] },
            sees_images: true,
            cache: new Map(),
            signal,
            read_image: async () => {
                throw new Error("should not read");
            },
        });

        expect(fitted[0]).toEqual({ role: "user", content: [image] });
    });

    test("a reading is kept across runs, so the same image isn't read twice", async () => {
        const readings = createReadingCache({ max: 4 });
        let reads = 0;
        const run = () =>
            prepareMessagesForModel({
                messages: [
                    { role: "user", content: [{ type: "image", url: "data:image/png;base64,CCCC" }] },
                ],
                model: { input_modalities: ["text"] },
                cache: new Map(),
                readings,
                signal,
                read_image: async () => {
                    reads++;
                    return "A cat.";
                },
            });

        await run();
        const second = await run();

        expect(reads).toBe(1);
        expect(readings.size()).toBe(1);
        expect(second[0]).toEqual({
            role: "user",
            content: [{ type: "text", text: "[Image: A cat.]" }],
        });
    });

    test("a reading made to redact secrets is not kept across runs", async () => {
        const readings = createReadingCache({ max: 4 });
        let reads = 0;
        const run = () =>
            prepareMessagesForModel({
                messages: [
                    {
                        role: "user",
                        content: [
                            {
                                type: "image",
                                url: "data:image/png;base64,DDDD",
                                redact: (text) => text.replaceAll("hunter2", "[secret]"),
                            },
                        ],
                    },
                ],
                model: { input_modalities: ["text"] },
                cache: new Map(),
                readings,
                signal,
                read_image: async () => {
                    reads++;
                    return "hunter2";
                },
            });

        const first = await run();
        await run();

        expect(first[0]).toEqual({
            role: "user",
            content: [{ type: "text", text: "[Image: [secret]]" }],
        });
        expect(reads).toBe(2);
        expect(readings.size()).toBe(0);
    });

    test("a redacted reading is kept within the run, so the image isn't read again every turn", async () => {
        // Every browser screenshot carries a redactor (secrets are cut from
        // what the vision model reads), so turning caching off to keep H3
        // once re-read the same screenshot on every turn of a run. The run's
        // own cache serves it, keyed apart from a plain reading, and nothing
        // of it outlives the run.
        const readings = createReadingCache({ max: 4 });
        const cache = new Map<string, string>();
        const url = "data:image/png;base64,FFFF";
        let reads = 0;
        const turn = () =>
            prepareMessagesForModel({
                messages: [
                    {
                        role: "user",
                        content: [{ type: "image", url, redact: (text) => text.replaceAll("hunter2", "[secret]") }],
                    },
                ],
                model: { input_modalities: ["text"] },
                cache,
                readings,
                signal,
                read_image: async () => {
                    reads++;
                    return "Signed in as hunter2.";
                },
            });

        await turn();
        const second = await turn();

        expect(reads).toBe(1);
        expect(second[0]).toEqual({
            role: "user",
            content: [{ type: "text", text: "[Image: Signed in as [secret].]" }],
        });
        expect(readings.size()).toBe(0);
    });

    test("a redacted reading is never served from an earlier unredacted reading of the same image", async () => {
        // The within-run cache is keyed by the image alone. An unredacted
        // reading of an image (a storage read) must not be handed back when
        // the same image is later read to cut a secret out (H3).
        const cache = new Map<string, string>();
        const url = "data:image/png;base64,EEEE";
        const read_image = async () => "the password is hunter2";

        const plain = await prepareMessagesForModel({
            messages: [{ role: "user", content: [{ type: "image", url }] }],
            model: { input_modalities: ["text"] },
            cache,
            readings: MediaReadings,
            signal,
            read_image,
        });
        expect(plain[0]).toEqual({
            role: "user",
            content: [{ type: "text", text: "[Image: the password is hunter2]" }],
        });

        const redacted = await prepareMessagesForModel({
            messages: [
                {
                    role: "user",
                    content: [{ type: "image", url, redact: (text) => text.replaceAll("hunter2", "[secret]") }],
                },
            ],
            model: { input_modalities: ["text"] },
            cache,
            readings: MediaReadings,
            signal,
            read_image,
        });
        expect(redacted[0]).toEqual({
            role: "user",
            content: [{ type: "text", text: "[Image: the password is [secret]]" }],
        });

        // The plain reading stays the only one kept: the redacted one is the
        // run's business alone, and the plain one is still served untouched.
        expect(MediaReadings.size()).toBe(1);
        const again = await prepareMessagesForModel({
            messages: [{ role: "user", content: [{ type: "image", url }] }],
            model: { input_modalities: ["text"] },
            cache,
            readings: MediaReadings,
            signal,
            read_image,
        });
        expect(again[0]).toEqual({
            role: "user",
            content: [{ type: "text", text: "[Image: the password is hunter2]" }],
        });
    });

    test("keeps a video for a model that takes video and reads it for one that doesn't", async () => {
        const video = { type: "video" as const, url: "data:video/mp4;base64,DDDD", name: "clip.mp4" };
        const watching = await prepareMessagesForModel({
            messages: [{ role: "user", content: [video] }],
            model: { input_modalities: ["text", "video"] },
            provider: { kind: "openrouter", base_url: "https://openrouter.ai/api/v1" },
            cache: new Map(),
            signal,
        });

        expect(watching[0]).toEqual({ role: "user", content: [video] });

        let reads = 0;
        const missing = await prepareMessagesForModel({
            messages: [{ role: "user", content: [video] }],
            model: { input_modalities: ["text", "image"] },
            cache: new Map(),
            signal,
            read_video: async () => {
                reads++;
                return "A cat crosses the yard.";
            },
        });

        expect(missing[0]).toMatchObject({
            content: [
                {
                    type: "text",
                    text: '[Video "clip.mp4", read for this model: A cat crosses the yard.]',
                },
            ],
        });

        /**
         * The same video in a later run is read from the shared cache, not
         * watched again.
         */
        await prepareMessagesForModel({
            messages: [{ role: "user", content: [video] }],
            model: { input_modalities: ["text", "image"] },
            cache: new Map(),
            signal,
            read_video: async () => {
                reads++;
                return "A dog.";
            },
        });

        expect(reads).toBe(1);
    });

    test("reads a video for a video-capable model whose provider doesn't accept one", async () => {
        const video = { type: "video" as const, url: "data:video/mp4;base64,FFFF", name: "clip.mp4" };
        const fitted = await prepareMessagesForModel({
            messages: [{ role: "user", content: [video] }],
            model: { input_modalities: ["text", "video"] },
            provider: { kind: "google", base_url: "https://generativelanguage.googleapis.com/v1beta/openai" },
            cache: new Map(),
            signal,
            read_video: async () => "A cat crosses the yard.",
        });

        expect(fitted[0]).toEqual({
            role: "user",
            content: [
                {
                    type: "text",
                    text: '[Video "clip.mp4", read for this model: A cat crosses the yard.]',
                },
            ],
        });
    });

    test("reads a video for a video-capable model when read_videos forces it", async () => {
        const video = { type: "video" as const, url: "data:video/mp4;base64,GGGG", name: "clip.mp4" };
        const fitted = await prepareMessagesForModel({
            messages: [{ role: "user", content: [video] }],
            model: { input_modalities: ["text", "video"] },
            read_videos: true,
            cache: new Map(),
            signal,
            read_video: async () => "A cat crosses the yard.",
        });

        expect(fitted[0]).toEqual({
            role: "user",
            content: [
                {
                    type: "text",
                    text: '[Video "clip.mp4", read for this model: A cat crosses the yard.]',
                },
            ],
        });
    });

    test("says when a video can't be read instead of failing", async () => {
        const fitted = await prepareMessagesForModel({
            messages: [
                {
                    role: "user",
                    content: [{ type: "video", url: "data:video/mp4;base64,EEEE", name: "clip.mp4" }],
                },
            ],
            model: { input_modalities: ["text"] },
            cache: new Map(),
            signal,
            read_video: async () => {
                throw new Error("No model that takes video is set up.");
            },
        });

        expect(fitted[0]).toMatchObject({
            content: [
                {
                    type: "text",
                    text: '[Video "clip.mp4", read for this model: couldn\'t be read. No model that takes video is set up.]',
                },
            ],
        });
    });

    test("media from an earlier turn is noted, not read again", async () => {
        let image_reads = 0;
        let video_reads = 0;
        const fitted = await prepareMessagesForModel({
            messages: [
                {
                    role: "user",
                    content: [
                        { type: "image", url: "data:image/png;base64,HHHH", name: "old.png" },
                        { type: "video", url: "data:video/mp4;base64,HHHH", name: "old.mp4" },
                    ],
                },
                { role: "assistant", content: "Covered." },
                { role: "user", content: "A follow-up with no media." },
            ],
            model: { input_modalities: ["text"] },
            cache: new Map(),
            signal,
            read_image: async () => {
                image_reads++;
                return "old image";
            },
            read_video: async () => {
                video_reads++;
                return "old video";
            },
        });

        expect(image_reads).toBe(0);
        expect(video_reads).toBe(0);
        expect(fitted[0]).toMatchObject({
            content: [
                { type: "text", text: '[Image "old.png": sent earlier in this conversation and covered then.]' },
                { type: "text", text: '[Video "old.mp4": sent earlier in this conversation and covered then.]' },
            ],
        });
        expect(fitted[2]).toEqual({ role: "user", content: "A follow-up with no media." });
    });

    test("reads images for a model that sees when the setting is off", async () => {
        const fitted = await prepareMessagesForModel({
            messages: [
                { role: "user", content: [{ type: "image", url: "data:image/png;base64,CCCC" }] },
            ],
            model: { input_modalities: ["text", "image"] },
            cache: new Map(),
            signal,
            read_image: async () => "A cat.",
        });

        expect(fitted[0]).toEqual({
            role: "user",
            content: [{ type: "text", text: "[Image: A cat.]" }],
        });
    });
});

test("a rejected image is remembered only for this run", async () => {
    let reads = 0;
    const run = (cache: Map<string, string>) => prepareMessagesForModel({
        messages, cache, signal, model: { input_modalities: ["text"] },
        read_image: async () => { reads++; throw new Error("media could not be screened"); },
        transcribe: async () => "ok",
    });
    const cache = new Map<string, string>();
    await run(cache);
    await run(cache);
    expect(reads).toBe(1);
    await run(new Map());
    expect(reads).toBe(2);
});
