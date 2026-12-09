import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import grabBotFile from "@/src/functions/backend/db/bot-files/grab-bot-file";
import grabPictureSource from "@/src/functions/backend/db/profile-images/grab-picture-source";
import transcribeAudio from "@/src/harness/audio/transcribe-audio";
import describeHarnessFailure from "@/src/harness/describe-harness-failure";
import mediaFilePath from "@/src/utils/media-file-path";
import parseFileRef from "@/src/utils/parse-file-ref";
import type { HarnessTool } from "../../types";
import { fileRef, type StorageToolContext } from "./storage-tool-context";

type Args = {
    file?: string | number;
    media_id?: number;
    language?: string;
};

/**
 * Turns an audio file's speech into text, using the same gate every
 * other media source uses (`grabPictureSource`): a file the run reaches
 * or the user's own upload. `read_file` also transcribes audio it is
 * handed; this is the deliberate, file-agnostic path (any format
 * `audioFormat` accepts, and an explicit language). A pure read: it can
 * be repeated, and it writes nothing.
 */
export default function transcribeAudioTool(context: StorageToolContext): HarnessTool<Args> {
    return {
        name: "transcribe_audio",
        description: `Turn the speech in an audio file into text. The source is a [file:ID] ref ("file") or an audio file the user uploaded ("media_id"). Anything past ${Math.round(AppData.HarnessMaxAudioBytes / (1024 * 1024))} MB is refused; split a long recording or trim it on a computer first. Pass "language" (an ISO code like "en") when you know it. read_file also transcribes audio; use either.`,
        schema: z.object({
            file: z
                .union([z.string().max(60), z.number().int().positive()])
                .optional()
                .describe(`The audio in your files, e.g. "[file:12]"`),
            media_id: z
                .number()
                .int()
                .positive()
                .optional()
                .describe(`An audio file the user uploaded, by media id`),
            language: z.string().max(10).optional().describe(`ISO language code, e.g. "en"`),
        }),
        run: async ({ args, signal }) => {
            const file_id = args.file != undefined ? parseFileRef({ ref: args.file }) : null;

            if (args.file != undefined && !file_id) {
                return `Give the audio as its [file:ID] ref, e.g. "[file:12]". list_files lists them.`;
            }

            if (!file_id == !args.media_id) {
                return `Give exactly one of "file" (a [file:ID] ref) and "media_id" (an upload).`;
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
                : `the uploaded audio (media id ${args.media_id})`;

            if (!media || media.media_type != "audio") {
                return `That isn't an audio file you can transcribe. Use list_files to find one.`;
            }

            const absolute = mediaFilePath({ write_path: media.media_write_path });
            const disk = absolute ? Bun.file(absolute) : null;

            if (!disk || !(await disk.exists())) {
                return `That audio file is missing on the server.`;
            }

            if (disk.size > AppData.HarnessMaxAudioBytes) {
                return `That recording is too long to transcribe (at most ${Math.round(AppData.HarnessMaxAudioBytes / (1024 * 1024))} MB). Split it or trim it on a computer first.`;
            }

            const bytes = new Uint8Array(await disk.arrayBuffer());
            const mime = (media.mime_type || "").toLowerCase().split(";")[0]!;
            const ext = (source_file?.name || media.title || "")
                .split(".")
                .pop()
                ?.toLowerCase() || "";

            const text = await transcribeAudio({
                audio: { data: bytes, format: audioFormat({ type: mime, ext }) },
                language: args.language,
                signal,
                bot_id: context.bot_id,
                workspace_id: context.workspace_id,
            }).catch((error: unknown) => {
                throw new Error(`Couldn't transcribe that audio: ${describeHarnessFailure({ error })}`);
            });

            return `${label}\n\n${text}`;
        },
    };
}

function audioFormat({ type, ext }: { type: string; ext: string }) {
    if (type.includes("mpeg") || ext == "mp3") return "mp3";
    if (type.includes("mp4") || ext == "m4a") return "m4a";
    if (type.includes("wav")) return "wav";
    if (type.includes("ogg")) return "ogg";
    if (type.includes("flac")) return "flac";
    return ext || "webm";
}
