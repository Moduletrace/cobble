import BlockedToolError from "../blocked-tool-error";
import { z } from "zod";
import recordBotFile from "@/src/functions/backend/db/bot-files/record-bot-file";
import { AppData } from "@/src/data/app-data";
import generateImage from "@/src/harness/image/generate-image";
import loadReferenceImages from "@/src/harness/image/load-reference-images";
import describeHarnessFailure from "@/src/harness/describe-harness-failure";
import HarnessError from "@/src/harness/harness-error";
import parseFileRef from "@/src/utils/parse-file-ref";
import type { HarnessTool } from "../../types";
import {
    describeScope,
    fileRef,
    findNamedScope,
    formatBytes,
    type StorageToolContext,
} from "./storage-tool-context";

type Args = {
    prompt: string;
    references?: (string | number)[];
    reference_media_ids?: number[];
    path?: string;
    size?: string;
    attach?: boolean;
    scope?: string;
};

/**
 * Makes an image with the image generation harness (image editing when it
 * passes reference images: files the run reaches or the user's uploads)
 * and saves it in the bot's files, so it can be sent, shown again later or
 * used by another run. It rides on the reply unless the bot says
 * otherwise: a coordinator made three versions, attached none, then asked
 * the user to pick a fix for pictures they had never seen. The bytes stay in the app's storage, never on a
 * computer.
 */
export default function generateImageTool(context: StorageToolContext): HarnessTool<Args> {
    const own = context.scopes[0];
    /**
     * A provider that never answers costs the whole request timeout and a
     * retry waits the same span again (one run spent 29 minutes on four).
     * This run gets one timeout, then a plain report.
     */
    let timed_out = false;

    return {
        name: "generate_image",
        description: `Make an image from a description and save it in your files. Describe what should be in it, in one clear prompt. To work from existing images (a logo to rework, a style or palette to follow, a photo to change), pass them as "references" ([file:ID] refs from list_files) or "reference_media_ids" (images the user uploaded), up to ${AppData.ImageReferenceMaxCount}, and say in the prompt what to take from each. For a new view or expression of an existing character, pass the original image as a reference. Never silently substitute a text-only generation. The image is saved (so you can show it again later) and rides on this reply, so the user sees what you made; pass "attach": false only for a draft you'll replace before you answer. Never ask the user to judge an image they haven't been sent. To only crop, resize, rotate or adjust an image you have, use transform_image instead: it needs no model and keeps the picture exactly as it is.`,
        schema: z.object({
            prompt: z.string().min(3).max(4000),
            references: z
                .array(z.union([z.string().max(60), z.number().int().positive()]))
                .max(AppData.ImageReferenceMaxCount)
                .optional()
                .describe(`Images in your files to work from, by [file:ID] ref, e.g. ["[file:12]"]`),
            reference_media_ids: z
                .array(z.number().int().positive())
                .max(AppData.ImageReferenceMaxCount)
                .optional()
                .describe(`Images the user uploaded to work from, by media id`),
            path: z
                .string()
                .max(300)
                .optional()
                .describe(`Where to save it, e.g. "images/cover.png"; one is named for you otherwise`),
            size: z
                .string()
                .max(20)
                .optional()
                .describe(`e.g. "1024x1024", when the model takes one`),
            attach: z
                .boolean()
                .optional()
                .describe(`Send it to the user with this reply (the default); false only for a draft you'll replace`),
            scope: z.string().optional().describe(`"bot:<id>" or "workspace:<id>"`),
        }),
        run: async ({ args, signal }) => {
            if (timed_out) {
                throw new Error(
                    `The image model timed out earlier in this run, so calling it again would wait the same ${Math.round(AppData.HarnessRequestTimeoutMs / 60_000)} minutes and fail the same way. Stop here and report what failed. Don't build the image another way unless the user asks for that.`,
                );
            }

            const named = args.scope
                ? findNamedScope({ scopes: context.scopes, name: args.scope })
                : own;

            if (!named) {
                return `You can't save there. Your directories: ${context.scopes
                    .map((s) => `${s.scope}:${s.owner_id}`)
                    .join(", ")}.`;
            }

            const attach = args.attach !== false;
            const file_ids = (args.references || []).map((ref) => parseFileRef({ ref }));

            if (file_ids.some((id) => !id)) {
                return `Give each reference as its [file:ID] ref, e.g. "[file:12]". list_files lists them.`;
            }

            const references = await loadReferenceImages({
                user_id: context.user_id,
                scopes: context.scopes,
                file_ids: file_ids as number[],
                media_ids: args.reference_media_ids,
            });

            const images = await generateImage({
                prompt: args.prompt,
                references,
                size: args.size,
                signal,
                bot_id: context.bot_id,
                workspace_id: context.workspace_id,
            }).catch((error: unknown) => {
                if (references.length) {
                    const reason = error instanceof HarnessError ? describeHarnessFailure({ error }) : "The image provider failed.";
                    throw new BlockedToolError(`I couldn't generate the image with the supplied references. ${reason}`);
                }
                timed_out = error instanceof HarnessError && error.timed_out;
                throw new Error(`Image generation isn't working: ${describeHarnessFailure({ error })}`);
            });

            if (!images.length && references.length) {
                throw new BlockedToolError("The image model returned no image when I supplied the references.");
            }

            if (!images.length) {
                return `The image model sent nothing back. Tell the user, and try a simpler prompt.`;
            }

            const saved: string[] = [];

            for (let index = 0; index < images.length; index++) {
                const image = images[index]!;
                const ext = image.media_type.includes("png")
                    ? "png"
                    : image.media_type.includes("webp")
                      ? "webp"
                      : "jpg";
                const name =
                    args.path && images.length == 1
                        ? args.path
                        : `${stripExtension({ path: args.path || "image" })}${images.length > 1 ? `-${index + 1}` : ""}.${ext}`;

                const file = await recordBotFile({
                    bot_id: context.bot_id,
                    scope: named.scope,
                    owner_id: named.owner_id,
                    path: name,
                    data: image.data,
                    purpose: "image",
                    source: "tool",
                    media_type: "image",
                    mime_type: image.media_type,
                    user_id: context.user_id,
                });

                if (attach && file.media_id) {
                    context.onAttach?.({ media_id: Number(file.media_id), name: file.name || "" });
                }

                saved.push(
                    `${file.path} (${formatBytes({ bytes: Number(file.size) || 0 })}) ${fileRef({ file_id: file.id! })}`,
                );
            }

            return `Made and saved ${saved.length} image(s) in ${describeScope(named)}:\n${saved.join("\n")}${
                attach
                    ? "\n\nIt's attached to this reply."
                    : "\n\nIt isn't attached to this reply, so the user hasn't seen it: write its [file:ID] ref in your answer if you ask them about it."
            }`;
        },
    };
}

function stripExtension({ path }: { path: string }) {
    return path.replace(/\.[a-zA-Z0-9]{1,5}$/, "");
}
