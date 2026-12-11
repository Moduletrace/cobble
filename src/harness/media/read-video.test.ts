import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import HarnessError from "../harness-error";
import videoRefusals from "./video-refusals";

/**
 * The cascade after the text model: the video reading setting's
 * video-capable models first, then the media reading setting's, then
 * sampled frames. Candidates and the provider are mocked; which tiers
 * get tried, and in what order, is the test.
 */
let harnesses: string[] = [];
let fail: string[] = [];
let reject_video: string[] = [];
let tried: string[] = [];
let modalitied: Record<string, string[]> = {
    video_reading: ["text", "video"],
    vision: ["text", "image", "video"],
};
let frames_reads = 0;
let unaccepted_provider = false;

const candidateFor = (harness: string) => ({
    key: `1:${harness}-model`,
    provider: unaccepted_provider
        ? {
              id: 2,
              kind: "google" as const,
              name: "Test",
              base_url: "https://generativelanguage.googleapis.com/v1beta/openai",
              api_key: "key",
          }
        : {
              id: 1,
              kind: "openrouter" as const,
              name: "Test",
              base_url: "https://openrouter.ai/api/v1",
              api_key: "key",
          },
    model: {
        slug: `${harness}-model`,
        input_modalities: modalitied[harness] || ["text"],
        output_modalities: ["text"],
        supports_tools: false,
    },
    source: "pinned" as const,
});

mock.module("@/src/harness/resolve/resolve-harness-candidates", () => ({
    default: async ({ harness }: { harness: string }) => {
        harnesses.push(harness);
        return [candidateFor(harness)];
    },
}));
mock.module("@/src/harness/resolve/grab-model-rest-ms", () => ({
    default: async () => 1000,
}));
mock.module("@/src/harness/providers/grab-harness-adapter", () => ({
    default: () => ({
        chat: async ({ candidate }: { candidate: { key?: string; model: { slug: string } } }) => {
            tried.push(candidate.model.slug);

            if (reject_video.includes(candidate.model.slug)) {
                throw new HarnessError({
                    message:
                        "OpenRouter: No allowed providers are available for the selected model.",
                    status: 404,
                    candidate_key: candidate.key,
                });
            }

            if (fail.includes(candidate.model.slug)) {
                throw new Error(`${candidate.model.slug} can't watch`);
            }

            return { text: `Watched by ${candidate.model.slug}.` };
        },
    }),
}));
mock.module("@/src/functions/backend/db/harness/grab-harness-setting", () => ({
    default: async ({ harness }: { harness: string }) => ({
        harness,
        fallback: true,
        enabled: true,
        options: {},
        source: "default",
    }),
}));
mock.module("@/src/harness/usage/record-harness-usage", () => ({
    default: async () => {},
}));

const readVideo = (await import("./read-video")).default;

const url = "data:video/mp4;base64,AAAA";
const no_frames = async () => {
    frames_reads++;
    return null;
};

beforeEach(() => {
    videoRefusals.clear();
    reject_video = [];
    tried = [];
});

afterAll(() => {
    mock.restore();
});

describe("readVideo", () => {
    test("the dedicated video reading setting watches first", async () => {
        harnesses = [];
        fail = [];
        modalitied = { video_reading: ["text", "video"], vision: ["text", "image", "video"] };
        frames_reads = 0;
        const progress_lines: string[] = [];

        const text = await readVideo({
            url,
            read_frames: no_frames,
            on_progress: async (line) => {
                progress_lines.push(line);
            },
        });

        expect(text).toBe("Watched by video_reading-model.");
        expect(harnesses).toEqual(["video_reading", "vision"]);
        expect(frames_reads).toBe(0);
        expect(progress_lines.some((line) => line.includes("Sending the video to a model"))).toBe(
            true,
        );
    });

    test("a model that can't take video is skipped, and a failing tier falls through to frames", async () => {
        harnesses = [];
        fail = ["vision-model"];
        modalitied = { video_reading: ["text", "image"], vision: ["text", "image", "video"] };
        frames_reads = 0;

        const progress_lines: string[] = [];

        const text = await readVideo({
            url,
            read_frames: async () => {
                frames_reads++;
                return "From sampled frames.";
            },
            on_progress: async (line) => {
                progress_lines.push(line);
            },
        });

        expect(text).toBe("From sampled frames.");
        expect(frames_reads).toBe(1);
        expect(progress_lines.some((line) => line.includes("sampled frames"))).toBe(true);
    });

    test("a candidate whose provider doesn't accept a video part is skipped to frames", async () => {
        harnesses = [];
        fail = [];
        modalitied = { video_reading: ["text", "video"], vision: ["text", "video"] };
        frames_reads = 0;
        unaccepted_provider = true;

        const text = await readVideo({
            url,
            read_frames: async () => {
                frames_reads++;
                return "From sampled frames.";
            },
        });

        expect(text).toBe("From sampled frames.");
        expect(frames_reads).toBe(1);
        expect(fail).toEqual([]);
        unaccepted_provider = false;
    });

    test("when nothing can watch and frames fail, the last error is thrown", async () => {
        fail = ["video_reading-model", "vision-model"];
        modalitied = { video_reading: ["text", "video"], vision: ["text", "video"] };

        await expect(readVideo({ url, read_frames: no_frames })).rejects.toThrow(
            "vision-model can't watch",
        );
    });

    test("a candidate whose provider already refused native video is skipped to frames", async () => {
        harnesses = [];
        fail = [];
        modalitied = { video_reading: ["text", "video"], vision: ["text", "video"] };
        frames_reads = 0;

        videoRefusals.set({ key: "1:video_reading-model" });
        videoRefusals.set({ key: "1:vision-model" });

        const text = await readVideo({
            url,
            read_frames: async () => {
                frames_reads++;
                return "From sampled frames.";
            },
        });

        expect(text).toBe("From sampled frames.");
        expect(frames_reads).toBe(1);
        expect(tried).toEqual([]);
    });

    test("a video rejection during reading is remembered for the next call", async () => {
        harnesses = [];
        fail = [];
        reject_video = ["video_reading-model", "vision-model"];
        modalitied = { video_reading: ["text", "video"], vision: ["text", "video"] };
        frames_reads = 0;

        const first = await readVideo({
            url,
            read_frames: async () => {
                frames_reads++;
                return "From sampled frames.";
            },
        });

        expect(first).toBe("From sampled frames.");
        expect(tried).toEqual(["video_reading-model", "vision-model"]);

        tried = [];
        frames_reads = 0;

        const second = await readVideo({
            url,
            read_frames: async () => {
                frames_reads++;
                return "From sampled frames.";
            },
        });

        expect(second).toBe("From sampled frames.");
        expect(tried).toEqual([]);
        expect(frames_reads).toBe(1);
    });
});
