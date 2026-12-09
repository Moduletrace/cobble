import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import grabBotFile from "@/src/functions/backend/db/bot-files/grab-bot-file";
import grabPictureSource from "@/src/functions/backend/db/profile-images/grab-picture-source";
import fetchVideoUrl from "@/src/harness/media/fetch-video-url";
import readVideo from "@/src/harness/media/read-video";
import describeHarnessFailure from "@/src/harness/describe-harness-failure";
import AppError from "@/src/utils/app-error";
import mediaFilePath from "@/src/utils/media-file-path";
import parseFileRef from "@/src/utils/parse-file-ref";
import type { HarnessTool } from "../../types";
import { fileRef, type StorageToolContext } from "./storage-tool-context";

type Args = {
    file?: string | number;
    media_id?: number;
    url?: string;
    focus?: string;
};

const SourceVideoTypes: Record<string, string> = {
    mp4: "video/mp4",
    webm: "video/webm",
    quicktime: "video/quicktime",
    mov: "video/quicktime",
};

/**
 * Watches a video and returns a text description, for a run whose text
 * model can't take video itself. The source is a file the run reaches,
 * the user's own upload, or an https URL: a direct media link is
 * streamed down under the cap, a watch page (YouTube) is downloaded
 * with yt-dlp on the server (`fetchVideoUrl`). All three are checked
 * before anything downloads, and a file read is capped at
 * `AppData.VideoSourceMaxBytes`, the same ceiling a video handed to
 * `generate_video` has. A pure read: it can be repeated, and it writes
 * nothing.
 */
export default function readVideoTool(context: StorageToolContext): HarnessTool<Args> {
    return {
        name: "read_video",
        description: `Watch a video and get back a text description of what's in it and what's said. Give exactly one source: a [file:ID] ref ("file"), an uploaded video's "media_id", or an https "url" (a direct video link, or a watch page like YouTube, which is downloaded on the server). A file must be MP4, WebM or QuickTime and at most ${Math.round(AppData.VideoSourceMaxBytes / (1024 * 1024))} MB; a URL is capped at ${Math.round(AppData.VideoUrlMaxBytes / (1024 * 1024))} MB. Say what to look for in "focus".`,
        schema: z.object({
            file: z
                .union([z.string().max(60), z.number().int().positive()])
                .optional()
                .describe(`The video in your files, e.g. "[file:12]"`),
            media_id: z
                .number()
                .int()
                .positive()
                .optional()
                .describe(`A video the user uploaded, by media id`),
            url: z
                .string()
                .max(2000)
                .optional()
                .describe(`An https video link or watch page, e.g. a YouTube URL`),
            focus: z
                .string()
                .max(500)
                .optional()
                .describe(`What to look for, e.g. "what does the speaker say about pricing?"`),
        }),
        timeout_ms: AppData.ReadVideoToolTimeoutMs,
        run: async ({ args, signal }) => {
            const present = [args.file != undefined, !!args.media_id, !!args.url].filter(Boolean).length;

            if (present != 1) {
                return `Give exactly one of "file" (a [file:ID] ref), "media_id" (an upload), or "url" (https).`;
            }

            const file_id = args.file != undefined ? parseFileRef({ ref: args.file }) : null;

            if (args.file != undefined && !file_id) {
                return `Give the video as its [file:ID] ref, e.g. "[file:12]". list_files lists them.`;
            }

            if (args.url) {
                const downloaded = await fetchVideoUrl({ url: args.url, signal }).catch((error: unknown) => {
                    if (error instanceof AppError) throw error;
                    throw new Error(`Couldn't get that video: ${describeHarnessFailure({ error })}`);
                });

                const text = await readVideo({
                    url: `data:${videoMime({ url: args.url, name: downloaded.name })};base64,${Buffer.from(downloaded.data).toString("base64")}`,
                    name: downloaded.name,
                    focus: args.focus,
                    signal,
                    bot_id: context.bot_id,
                    workspace_id: context.workspace_id,
                }).catch((error: unknown) => {
                    throw new Error(`Couldn't read that video: ${describeHarnessFailure({ error })}`);
                });

                return `The video at ${args.url}${downloaded.name ? ` (${downloaded.name})` : ""}\n\n${text}`;
            }

            const source_file = file_id
                ? await grabBotFile({ scopes: context.scopes, file_id })
                : null;
            const media = await grabPictureSource({
                user_id: context.user_id,
                scopes: context.scopes,
                file_id: file_id ?? undefined,
                media_id: args.media_id,
            });

            const label = source_file
                ? `${source_file.path} ${fileRef({ file_id: file_id! })}`
                : `the uploaded video (media id ${args.media_id})`;

            const type = SourceVideoTypes[(media?.mime_type || "").replace(/^video\//, "").toLowerCase()];

            if (!media || media.media_type != "video" || !type) {
                return `That isn't a video you can read (MP4, WebM or QuickTime). Use list_files to find one.`;
            }

            const absolute = mediaFilePath({ write_path: media.media_write_path });
            const disk = absolute ? Bun.file(absolute) : null;

            if (!disk || !(await disk.exists())) {
                return `That video is missing on the server.`;
            }

            if (disk.size > AppData.VideoSourceMaxBytes) {
                return `That video is too large to read (at most ${Math.round(AppData.VideoSourceMaxBytes / (1024 * 1024))} MB). Trim or shrink it on a computer first.`;
            }

            const bytes = new Uint8Array(await disk.arrayBuffer());

            const text = await readVideo({
                url: `data:${type};base64,${Buffer.from(bytes).toString("base64")}`,
                name: source_file?.name || media.title || undefined,
                focus: args.focus,
                signal,
                bot_id: context.bot_id,
                workspace_id: context.workspace_id,
            }).catch((error: unknown) => {
                throw new Error(`Couldn't read that video: ${describeHarnessFailure({ error })}`);
            });

            return `${label}\n\n${text}`;
        },
    };
}

function videoMime({ url, name }: { url: string; name?: string }) {
    const ext = (name?.split(".").pop() || url.split(/[.?#]/).find((part) => SourceVideoTypes[part.toLowerCase()]) || "mp4").toLowerCase();

    return SourceVideoTypes[ext] || "video/mp4";
}
