import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import type { S3Area } from "@/src/dict/s3-dict";
import recordBotFile from "@/src/functions/backend/db/bot-files/record-bot-file";
import grabS3BucketConfig from "@/src/functions/backend/db/s3-buckets/grab-s3-bucket-config";
import makeS3Client from "@/src/functions/backend/s3/make-s3-client";
import AppError from "@/src/utils/app-error";
import type { HarnessTool } from "../../types";
import { fileRef, formatBytes } from "../storage/storage-tool-context";
import { S3AreaDescription, S3Areas, pickS3Bucket, s3KeyFor, type S3ToolContext } from "./s3-tool-context";

type Args = { bucket?: string; area?: S3Area; path: string; save_as?: string };

/**
 * Copies an object into the bot's own files, where the file tools and the
 * media readers work with it.
 */
export default function s3DownloadTool(context: S3ToolContext): HarnessTool<Args> {
    const own = context.scopes[0];

    return {
        name: "s3_download",
        description: `Copy an object from an S3 bucket into your files ("save_as" is its path there; the object's own name by default), where read_file, read_image and the rest can use it. ${S3AreaDescription}`,
        schema: z.object({
            bucket: z.string().max(100).optional(),
            area: z.enum(S3Areas).optional(),
            path: z.string().min(1).max(AppData.BotFilePathMaxChars),
            save_as: z.string().max(AppData.BotFilePathMaxChars).optional(),
        }),
        run: async ({ args }) => {
            if (!own) throw new AppError("You have no files to save into.");

            const row = pickS3Bucket({ context, name: args.bucket });
            const key = s3KeyFor({ context, area: args.area, path: args.path });
            const object = makeS3Client({ config: await grabS3BucketConfig({ row }), bucket: row.bucket! }).file(key);

            if (!(await object.exists())) return `There is no ${args.path} in ${row.bucket}.`;

            const saved = await recordBotFile({
                bot_id: context.bot_id,
                scope: own.scope,
                owner_id: own.owner_id,
                path: args.save_as?.trim() || args.path.split("/").pop() || "download",
                data: new Uint8Array(await object.arrayBuffer()),
                purpose: "artifact",
                source: "bot-write",
                user_id: context.user_id,
            });

            return `Saved ${saved.path} (${formatBytes({ bytes: Number(saved.size) || 0 })}) in your files. ${fileRef({ file_id: saved.id! })}`;
        },
    };
}
