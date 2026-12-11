import { spawn } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AppData } from "@/src/data/app-data";
import { ReadVideoPrompt } from "@/src/data/harness-prompts";
import type { HarnessWireParams } from "@/src/dict/harness-parameter-dict";
import transcribeAudio from "../audio/transcribe-audio";
import HarnessError from "../harness-error";
import grabHarnessAdapter from "../providers/grab-harness-adapter";
import resolveHarnessCandidates from "../resolve/resolve-harness-candidates";
import withCandidates from "../resolve/with-candidates";
import type { HarnessCandidate, HarnessUsage } from "../types";
import grabChatParams from "../text/grab-chat-params";
import flattenSentParams from "../usage/flatten-sent-params";
import buildUsageCall from "../usage/build-usage-call";
import recordHarnessUsage from "../usage/record-harness-usage";
import isVideoRejection from "./is-video-rejection";
import readImage from "./read-image";
import videoPartAccepted from "./video-part-accepted";
import videoRefusals from "./video-refusals";

type Params = {
    /**
     * A `data:` or https URL of the video.
     */
    url: string;
    name?: string;
    /**
     * What to look for, added to the standard reading prompt: the watch
     * tiers get it as a prompt line, the frames tier as the note telling
     * the reading model what the user is after.
     */
    focus?: string;
    signal?: AbortSignal;
    /**
     * Reads media and frames with this bot's models when it has its own.
     */
    bot_id?: number | string;
    /**
     * The workspace the call is in: its models apply to the bots with none of their own.
     */
    workspace_id?: number | string | null;
    /**
     * Test seam: the frames fallback, as a fake.
     */
    read_frames?: typeof readVideoFrames;
    transcribe?: typeof transcribeAudio;
    /**
     * What the cascade is doing now, said while it waits (a model taking
     * the video, frames being sampled), so a long read doesn't look
     * stuck. Best effort.
     */
    on_progress?: (text: string) => Promise<void> | void;
};

/**
 * Watches a video for a text model that can't take video itself, and
 * returns a description as text. The cascade, after the text model was
 * passed over: the dedicated video reading setting's models that take
 * video (falling back to the media reading setting's), then sampled
 * frames read by the media reading harness plus the soundtrack
 * transcribed. A tier that can't run falls through to the next; only an
 * abort stops the cascade.
 */
export default async function readVideo(params: Params) {
    const { url, focus, signal, bot_id, workspace_id } = params;
    /**
     * A tier candidate watches natively only where its provider accepts
     * the video part and hasn't already refused one; the rest fall
     * through to the sampled frames.
     */
    const takes_video = (candidate: HarnessCandidate) =>
        candidate.model.input_modalities.includes("video") &&
        videoPartAccepted({ provider: candidate.provider }) &&
        !videoRefusals.get({ key: candidate.key });

    const tiers: { harness: "video_reading" | "vision"; candidates: HarnessCandidate[] }[] = [];

    for (const harness of ["video_reading", "vision"] as const) {
        const candidates = await resolveHarnessCandidates({ harness, bot_id, workspace_id })
            .then((list) => list.filter(takes_video))
            .catch(() => [] as HarnessCandidate[]);

        if (candidates.length) tiers.push({ harness, candidates });
    }

    let last_error: unknown = null;

    if (tiers.length) {
        await params.on_progress?.("Sending the video to a model that can watch it…");
    }

    for (const tier of tiers) {
        try {
            return await watchWith({
                harness: tier.harness,
                candidates: tier.candidates,
                url,
                focus,
                signal,
                bot_id,
                workspace_id,
            });
        } catch (error) {
            if (isAbort({ error, signal })) throw error;
            last_error = error;
        }
    }

    await params.on_progress?.("No model can watch it: reading the video from sampled frames…");

    const frames = await (params.read_frames || readVideoFrames)({
        url,
        name: params.name,
        focus,
        signal,
        bot_id,
        workspace_id,
        transcribe: params.transcribe,
    }).catch((error: unknown) => {
        if (isAbort({ error, signal })) throw error;
        return null;
    });

    if (frames) return frames;

    throw last_error instanceof Error
        ? last_error
        : new HarnessError({
              message: `No model that takes video is set up, and the video's frames couldn't be read.`,
              retryable: true,
          });
}

async function watchWith({
    harness,
    candidates,
    url,
    focus,
    signal,
    bot_id,
    workspace_id,
}: {
    harness: "video_reading" | "vision";
    candidates: HarnessCandidate[];
    url: string;
    focus?: string;
    signal?: AbortSignal;
    bot_id?: number | string;
    workspace_id?: number | string | null;
}) {
    const saved_params = await grabChatParams({ harness, bot_id, workspace_id });

    const { result } = await withCandidates<{
        text: string;
        usage?: HarnessUsage;
        sent_params: HarnessWireParams;
    }>({
        harness,
        candidates,
        on_success: async ({ candidate, result: answer, failed, resting }): Promise<void> =>
            await recordHarnessUsage({
                call: buildUsageCall({
                    harness,
                    candidate,
                    usage: answer.usage,
                    failed,
                    resting,
                    settings: {
                        settings_source: saved_params.source,
                        params: flattenSentParams({ params: answer.sent_params }),
                    },
                }),
            }),
        run: async (candidate) => {
            const sent_params = saved_params.paramsFor(candidate.model);
            let answer;

            try {
                answer = await grabHarnessAdapter({
                    kind: candidate.provider.kind,
                }).chat({
                    candidate,
                    messages: [
                        {
                            role: "user",
                            content: [
                                {
                                    type: "text",
                                    text: focus
                                        ? `${ReadVideoPrompt}\n\nPay special attention to: ${focus}`
                                        : ReadVideoPrompt,
                                },
                                { type: "video", url },
                            ],
                        },
                    ],
                    params: sent_params,
                    signal: signal || new AbortController().signal,
                });
            } catch (error) {
                if (isVideoRejection(error)) {
                    videoRefusals.set({ key: candidate.key });
                }

                throw error;
            }

            if (!answer.text?.trim()) {
                throw new HarnessError({
                    message: `The model couldn't read the video.`,
                    retryable: true,
                    candidate_key: candidate.key,
                });
            }

            return { text: answer.text.trim(), usage: answer.usage, sent_params };
        },
    });

    return result.text;
}

/**
 * Samples frames from the video (ffmpeg, in the app process) and
 * transcribes its soundtrack when it has one, then reads the frames
 * with the media reading harness. Returns null when ffmpeg produced
 * nothing usable, so the caller can say so instead of guessing.
 */
export async function readVideoFrames({
    url,
    name,
    focus,
    signal,
    bot_id,
    workspace_id,
    transcribe = transcribeAudio,
}: {
    url: string;
    name?: string;
    focus?: string;
    signal?: AbortSignal;
    bot_id?: number | string;
    workspace_id?: number | string | null;
    transcribe?: typeof transcribeAudio;
}) {
    const bytes = await videoBytes({ url, signal });
    if (!bytes) return null;

    const dir = await mkdtemp(join(tmpdir(), "cobble-video-"));

    try {
        const source = join(dir, "input");
        await writeFile(source, bytes);

        const count = AppData.VideoReadingFrameCount;
        await runFfmpeg({
            args: [
                "-i",
                source,
                "-vf",
                `fps=1,scale=${AppData.VideoReadingFrameMaxSide}:${AppData.VideoReadingFrameMaxSide}:force_original_aspect_ratio=decrease`,
                "-frames:v",
                String(count),
                join(dir, "frame-%02d.jpg"),
            ],
            signal,
        }).catch(() => -1);

        const frame_files = (await readdir(dir)).filter((file) => file.startsWith("frame-")).sort();
        const parts: string[] = [];

        if (frame_files.length) {
            for (const file of frame_files) {
                signal?.throwIfAborted();
                const data = await readFile(join(dir, file));
                const reading = await readImage({
                    url: `data:image/jpeg;base64,${data.toString("base64")}`,
                    focus,
                    signal,
                    bot_id,
                    workspace_id,
                }).catch((error: unknown) => {
                    if (isAbort({ error, signal })) throw error;
                    return "";
                });

                if (reading.trim()) parts.push(reading.trim());
            }
        }

        const transcript = await extractAudio({ dir, source, signal })
            .then(async (audio) =>
                audio
                    ? await transcribe({
                          audio: { data: audio, format: "mp3" },
                          signal,
                          bot_id,
                          workspace_id,
                      }).catch(() => "")
                    : "",
            )
            .catch(() => "");

        if (transcript.trim()) parts.push(`Spoken audio, transcribed: ${transcript.trim()}`);

        if (!parts.length) return null;

        return [
            `A video${name ? ` "${name}"` : ""}, read from ${frame_files.length} sampled frame${frame_files.length == 1 ? "" : "s"}${transcript.trim() ? " and its soundtrack" : ""}:`,
            ...parts,
        ].join("\n\n");
    } finally {
        await rm(dir, { recursive: true, force: true }).catch(() => {});
    }
}

async function extractAudio({
    dir,
    source,
    signal,
}: {
    dir: string;
    source: string;
    signal?: AbortSignal;
}) {
    const target = join(dir, "soundtrack.mp3");
    const code = await runFfmpeg({
        args: ["-i", source, "-vn", "-ac", "1", "-b:a", "64k", target],
        signal,
    }).catch(() => -1);

    if (code != 0) return null;

    const data = await readFile(target).catch(() => null);
    return data?.byteLength ? data : null;
}

async function videoBytes({ url, signal }: { url: string; signal?: AbortSignal }) {
    if (!url.startsWith("data:")) {
        const res = await fetch(url, { signal }).catch(() => null);
        if (!res?.ok) return null;
        return Buffer.from(await res.arrayBuffer().catch(() => new ArrayBuffer(0)));
    }

    const comma = url.indexOf(",");
    if (comma < 0) return null;

    try {
        return Buffer.from(url.slice(comma + 1), "base64");
    } catch {
        return null;
    }
}

async function runFfmpeg({ args, signal }: { args: string[]; signal?: AbortSignal }) {
    return await new Promise<number>((resolve, reject) => {
        const child = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], {
            stdio: ["ignore", "ignore", "pipe"],
        });
        let stderr = "";

        child.stderr.on("data", (chunk) => {
            if (stderr.length < 8192) stderr += String(chunk);
        });
        child.on("error", (error) => reject(error));
        child.on("close", (code) => resolve(code ?? -1));

        if (signal) {
            if (signal.aborted) {
                child.kill("SIGKILL");
                reject(signal.reason || new Error("aborted"));
                return;
            }
            signal.addEventListener(
                "abort",
                () => {
                    child.kill("SIGKILL");
                },
                { once: true },
            );
        }
    });
}

function isAbort({ error, signal }: { error: unknown; signal?: AbortSignal }) {
    return Boolean(signal?.aborted) || (error instanceof HarnessError && error.code == "aborted");
}
