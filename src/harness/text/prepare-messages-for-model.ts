import { MediaReadNote } from "@/src/data/harness-prompts";
import transcribeAudio from "../audio/transcribe-audio";
import HarnessError from "../harness-error";
import type { ReadingCache } from "../media/create-reading-cache";
import audioReadingKey from "../media/audio-reading-key";
import imageReadingKey from "../media/image-reading-key";
import MediaReadings from "../media/media-readings";
import readImage from "../media/read-image";
import shrinkImageForReading from "../media/shrink-image-for-reading";
import { AppData } from "@/src/data/app-data";
import readVideo from "../media/read-video";
import videoReadingKey from "../media/video-reading-key";
import type {
    HarnessContentPart,
    HarnessMessage,
    HarnessModelInfo,
    HarnessProviderConfig,
} from "../types";
import videoPartAccepted from "../media/video-part-accepted";

/**
 * How a reading made to cut secrets out is keyed apart from the plain one:
 * the two are never served for each other, and the run's cache keeps them
 * both (H3).
 */
const RedactedReadingSuffix = ":redacted";

type Params = {
    messages: HarnessMessage[];
    model: Pick<HarnessModelInfo, "input_modalities">;
    /**
     * The candidate's provider. A video part stays native only where the
     * provider accepts one (`videoPartAccepted`); elsewhere it is read
     * through the cascade even when the catalog says the model takes
     * video. Omitted counts as unaccepted, so a call that doesn't know
     * its provider reads videos rather than risking the shape.
     */
    provider?: HarnessProviderConfig;
    /**
     * The text setting lets the model look at images itself
     * (`textSeesImages`). Off: every image is read for it, even when the
     * model takes images.
     */
    sees_images?: boolean;
    /**
     * Force every video through the reading cascade, even when the model
     * takes video: set when the same candidate already rejected a native
     * video (its provider can't serve this model with video input), so
     * the retry keeps the model and defers only the video.
     */
    read_videos?: boolean;
    /**
     * Readings by media key, kept across candidates and steps so nothing is
     * read twice.
     */
    cache: Map<string, string>;
    /**
     * Readings kept across runs (`MediaReadings`), so an image the
     * conversation carries is read once rather than once per reply. An
     * image with a `redact` is never written here: a secret's reading must
     * not outlive the run that asked for it.
     */
    readings?: ReadingCache;
    signal: AbortSignal;
    /**
     * Reads media with this bot's models when it has its own.
     */
    bot_id?: number | string;
    /**
     * The workspace the call is in: its models apply to the bots with none of their own.
     */
    workspace_id?: number | string | null;
    read_image?: typeof readImage;
    read_video?: typeof readVideo;
    transcribe?: typeof transcribeAudio;
    /**
     * Said before a media reading starts (an image read, a video read
     * or watched, audio transcribed): a reading can take a while, and
     * the run otherwise shows nothing until the turn answers.
     */
    on_progress?: (text: string) => Promise<void> | void;
};

/**
 * Fits messages to a model's inputs: images it can't see (attached or
 * returned by tools) are read by the media reading harness, audio it
 * can't hear is transcribed and video it can't take is watched by a
 * video reading model (or, failing that, sampled frames plus the
 * soundtrack), each replaced with a `[bracketed]` reading. When the
 * text setting turns on the model's own media reading, a model that
 * takes images gets them as they are, and the media reading harness is
 * only the fallback. A part that can't be read says so instead of
 * failing the call.
 */
export default async function prepareMessagesForModel({
    messages,
    model,
    provider,
    sees_images = false,
    read_videos = false,
    cache,
    readings = MediaReadings,
    signal,
    bot_id,
    workspace_id,
    read_image = readImage,
    read_video = readVideo,
    transcribe = transcribeAudio,
    on_progress,
}: Params): Promise<HarnessMessage[]> {
    const sees = sees_images && model.input_modalities.includes("image");
    const hears = model.input_modalities.includes("audio");
    const watches =
        !read_videos &&
        model.input_modalities.includes("video") &&
        videoPartAccepted({ provider });
    let replaced = false;
    /**
     * Media sent since the last assistant message is this turn's to read.
     * Older media was read in the turn it arrived in (and the assistant
     * already answered from that reading): reading it again on every
     * later turn re-shows the cascade - and after a restart, when the
     * shared readings cache is empty, re-runs it in full - for media the
     * user is no longer asking about. It is replaced with a note instead.
     */
    const last_assistant = messages.reduce(
        (last, message, index) => (message.role == "assistant" ? index : last),
        -1,
    );

    const earlierNote = ({ part }: { part: HarnessContentPart }) => {
        const name = "name" in part && part.name ? ` "${part.name}"` : "";

        if (part.type == "video") return `[Video${name}: sent earlier in this conversation and covered then.]`;
        if (part.type == "audio") return `[Audio${name}: sent earlier in this conversation and covered then.]`;

        return `[Image${name}: sent earlier in this conversation and covered then.]`;
    };

    const fitPart = async (
        part: HarnessContentPart,
        { fresh }: { fresh: boolean },
    ): Promise<HarnessContentPart> => {
        if ((part.type == "image" && !sees || part.type == "video" && !watches || part.type == "audio" && !hears) && !fresh) {
            replaced = true;
            return { type: "text", text: earlierNote({ part }) };
        }

        if (part.type == "image" && !sees) {
            replaced = true;
            return {
                type: "text",
                text: await readOnce({
                    /**
                     * A reading cut for a secret is kept apart: an earlier
                     * unredacted reading of the same image must never be
                     * served back without the secret cut (H3).
                     */
                    key: `${imageReadingKey({ url: part.url, focus: part.focus })}${part.redact ? RedactedReadingSuffix : ""}`,
                    label: `Image${part.name ? ` "${part.name}"` : ""}`,
                    cache,
                    readings,
                    share: !part.redact,
                    signal,
                    on_progress,
                    progress_text: `Reading an image${part.name ? `, ${part.name}` : ""}…`,
                    read: async () => {
                        const reading = await read_image({
                            url: part.url,
                            focus: part.focus,
                            signal,
                            bot_id,
                            workspace_id,
                        });

                        return part.redact ? part.redact(reading) : reading;
                    },
                }),
            };
        }

        /**
         * The model looks at it itself: sent at a size it still reads, since
         * the transcript carries it again on every turn. Kept for the run, so
         * it is resized once.
         */
        if (part.type == "image") {
            const key = `sent:${imageReadingKey({ url: part.url })}`;
            const url =
                cache.get(key) ??
                (await shrinkImageForReading({
                    url: part.url,
                    max_side: AppData.HarnessSeenImageMaxSide,
                    max_bytes: AppData.HarnessSeenImageMaxBytes,
                }));

            cache.set(key, url);

            return url == part.url ? part : { ...part, url };
        }

        if (part.type == "video" && !watches) {
            replaced = true;
            return {
                type: "text",
                text: await readOnce({
                    key: videoReadingKey({ url: part.url }),
                    label: `Video${part.name ? ` "${part.name}"` : ""}, read for this model`,
                    cache,
                    readings,
                    share: true,
                    signal,
                    on_progress,
                    progress_text: `Reading a video${part.name ? `, ${part.name}` : ""}…`,
                    read: () =>
                        read_video({ url: part.url, name: part.name, signal, bot_id, workspace_id, on_progress }),
                }),
            };
        }

        if (part.type == "audio" && !hears) {
            replaced = true;
            return {
                type: "text",
                text: await readOnce({
                    key: audioReadingKey({ data: part.data }),
                    label: `Audio${part.name ? ` "${part.name}"` : ""}, transcribed`,
                    cache,
                    readings,
                    share: true,
                    signal,
                    on_progress,
                    progress_text: `Transcribing audio${part.name ? `, ${part.name}` : ""}…`,
                    read: () =>
                        transcribe({
                            audio: {
                                data: Buffer.from(part.data, "base64"),
                                format: part.format,
                            },
                            signal,
                            bot_id,
                            workspace_id,
                        }),
                }),
            };
        }

        return part;
    };

    const fitted: HarnessMessage[] = [];

    for (const [index, message] of messages.entries()) {
        if (message.role == "user" && typeof message.content != "string") {
            const content: HarnessContentPart[] = [];

            for (const part of message.content) {
                content.push(await fitPart(part, { fresh: index > last_assistant }));
            }

            fitted.push({ ...message, content });
        } else {
            fitted.push(message);
        }
    }

    if (!replaced) return fitted;

    const system = fitted.findIndex((message) => message.role == "system");

    if (system >= 0) {
        const message = fitted[system] as { role: "system"; content: string };
        fitted[system] = {
            role: "system",
            content: `${message.content}\n\n${MediaReadNote}`,
        };
    }

    return fitted;
}

async function readOnce({
    key,
    label,
    cache,
    readings,
    share,
    signal,
    on_progress,
    progress_text,
    read,
}: {
    key: string;
    label: string;
    cache: Map<string, string>;
    readings: ReadingCache;
    on_progress?: (text: string) => Promise<void> | void;
    progress_text?: string;
    /**
     * Whether the reading may be kept across runs. Not for an image read
     * so a secret can be cut out of it: that reading belongs to this run.
     */
    share: boolean;
    signal: AbortSignal;
    read: () => Promise<string>;
}) {
    /**
     * The run's own cache serves both kinds, since its key carries the kind
     * (`RedactedReadingSuffix`): one run, one set of secrets, so a redacted
     * reading is reused within it and never mistaken for an unredacted one.
     * Only an unredacted reading goes on to `readings`, which outlives the
     * run (H3).
     */
    const cached = cache.get(key) ?? (share ? readings.get({ key }) : undefined);

    if (cached !== undefined) {
        cache.set(key, cached);
        return cached;
    }

    if (on_progress && progress_text) {
        await Promise.resolve(on_progress(progress_text)).catch(() => {});
    }

    try {
        const text = `[${label}: ${await read()}]`;

        cache.set(key, text);

        if (share) readings.set({ key, text });

        return text;
    } catch (error: unknown) {
        if (signal.aborted || (error instanceof HarnessError && error.code == "aborted")) {
            throw error;
        }

        const failure = `[${label}: couldn't be read. ${error instanceof Error ? error.message : String(error)}]`;

        // An identical rejected attachment cannot improve on the next turn.
        // Keep this only in the run cache and let transient failures retry.
        if (/media could not be screened|unsupported media type/i.test(failure)) cache.set(key, failure);
        return failure;
    }
}
