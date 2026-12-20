import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import type { S3Area } from "@/src/dict/s3-dict";
import grabBotFile from "@/src/functions/backend/db/bot-files/grab-bot-file";
import grabS3BucketConfig from "@/src/functions/backend/db/s3-buckets/grab-s3-bucket-config";
import makeS3Client from "@/src/functions/backend/s3/make-s3-client";
import AppError from "@/src/utils/app-error";
import mediaFilePath from "@/src/utils/media-file-path";
import type { HarnessTool } from "../../types";
import { formatBytes } from "../storage/storage-tool-context";
import { S3AreaDescription, S3Areas, pickS3Bucket, s3KeyFor, type S3ToolContext } from "./s3-tool-context";

type Args = {
    bucket?: string;
    area?: S3Area;
    path: string;
    content?: string;
    file_id?: number;
    from_path?: string;
};

/**
 * Puts an object into a bucket: text written here, or one of the bot's own
 * files (any kind, streamed). Writing over a key replaces it.
 */
export default function s3WriteTool(context: S3ToolContext): HarnessTool<Args> {
    return {
        name: "s3_write",
        description: `Save an object in an S3 bucket, replacing one with the same path. Give "content" (text) or the file to upload from your own files with "file_id" (its [file:ID] id) or "from_path". ${S3AreaDescription}`,
        schema: z.object({
            bucket: z.string().max(100).optional(),
            area: z.enum(S3Areas).optional(),
            path: z.string().min(1).max(AppData.BotFilePathMaxChars).describe(`Where it goes, e.g. "exports/q3.csv"`),
            content: z.string().max(AppData.BotFileWriteMaxChars).optional(),
            file_id: z.number().int().positive().optional(),
            from_path: z.string().max(AppData.BotFilePathMaxChars).optional(),
        }),
        run: async ({ args }) => {
            const row = pickS3Bucket({ context, name: args.bucket });
            const key = s3KeyFor({ context, area: args.area, path: args.path });

            if (key.endsWith("/")) throw new AppError("The path has to name an object, not a folder.");

            const file = makeS3Client({ config: await grabS3BucketConfig({ row }), bucket: row.bucket! }).file(key);

            if (args.content !== undefined) {
                await file.write(args.content);

                return `Saved ${args.path} in ${row.bucket} (${formatBytes({ bytes: new TextEncoder().encode(args.content).length })}).`;
            }

            if (!args.file_id && !args.from_path) {
                throw new AppError(`Give "content", or the file to upload with "file_id" or "from_path".`);
            }

            const source = await grabBotFile({
                scopes: context.scopes,
                file_id: args.file_id,
                scope: context.scopes[0]?.scope,
                owner_id: context.scopes[0]?.owner_id,
                path: args.from_path,
            });

            const absolute = source?.media ? mediaFilePath({ write_path: source.media.media_write_path }) : null;

            if (!source || !absolute) throw new AppError("That file isn't in your files.");

            await file.write(Bun.file(absolute));

            return `Uploaded ${source.path} to ${args.path} in ${row.bucket} (${formatBytes({ bytes: Number(source.size) || 0 })}).`;
        },
    };
}
