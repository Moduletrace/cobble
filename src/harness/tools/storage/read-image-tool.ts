import { z } from "zod";
import grabBotFile from "@/src/functions/backend/db/bot-files/grab-bot-file";
import grabPictureSource from "@/src/functions/backend/db/profile-images/grab-picture-source";
import readImage from "@/src/harness/media/read-image";
import describeHarnessFailure from "@/src/harness/describe-harness-failure";
import mediaFilePath from "@/src/utils/media-file-path";
import parseFileRef from "@/src/utils/parse-file-ref";
import type { HarnessTool } from "../../types";
import { fileRef, type StorageToolContext } from "./storage-tool-context";

type Args = {
    file?: string | number;
    media_id?: number;
    focus?: string;
};

/**
 * Reads an image by having the vision model describe it, for a run whose
 * text model can't see (or a format it refuses: SVG, HEIC). `read_file`
 * hands pixels to a seeing model inline; this always returns words, and
 * `focus` asks the reading model for one part of the picture. A pure
 * read: it can be repeated, and it writes nothing.
 */
export default function readImageTool(context: StorageToolContext): HarnessTool<Args> {
    return {
        name: "read_image",
        description: `Look at an image and get a text description of it. The source is a [file:ID] ref ("file") or an image the user uploaded ("media_id"). Say what to look for in "focus" (e.g. "read the footer text", "which chart is higher?"); without it you get a general description. Pictures read_file shows you inline stay with read_file; use this for a format you can't see (e.g. SVG) or for words about one part.`,
        schema: z.object({
            file: z
                .union([z.string().max(60), z.number().int().positive()])
                .optional()
                .describe(`The image in your files, e.g. "[file:12]"`),
            media_id: z
                .number()
                .int()
                .positive()
                .optional()
                .describe(`An image the user uploaded, by media id`),
            focus: z
                .string()
                .max(500)
                .optional()
                .describe(`What to look for, e.g. "read the numbers in the table"`),
        }),
        run: async ({ args, signal }) => {
            const file_id = args.file != undefined ? parseFileRef({ ref: args.file }) : null;

            if (args.file != undefined && !file_id) {
                return `Give the image as its [file:ID] ref, e.g. "[file:12]". list_files lists them.`;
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
                : `the uploaded image (media id ${args.media_id})`;

            if (!media || media.media_type != "image") {
                return `That isn't an image you can read. Use list_files to find one.`;
            }

            const absolute = mediaFilePath({ write_path: media.media_write_path });
            const disk = absolute ? Bun.file(absolute) : null;

            if (!disk || !(await disk.exists())) {
                return `That image is missing on the server.`;
            }

            const mime = (media.mime_type || "image/png").toLowerCase().split(";")[0]!;
            const bytes = new Uint8Array(await disk.arrayBuffer());

            const text = await readImage({
                url: `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`,
                focus: args.focus,
                signal,
                bot_id: context.bot_id,
                workspace_id: context.workspace_id,
            }).catch((error: unknown) => {
                throw new Error(`Couldn't read that image: ${describeHarnessFailure({ error })}`);
            });

            return `${label}\n\n${text}`;
        },
    };
}
