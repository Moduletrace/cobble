import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import type { S3Area } from "@/src/dict/s3-dict";
import grabS3BucketConfig from "@/src/functions/backend/db/s3-buckets/grab-s3-bucket-config";
import makeS3Client from "@/src/functions/backend/s3/make-s3-client";
import type { HarnessTool } from "../../types";
import { formatBytes } from "../storage/storage-tool-context";
import { S3AreaDescription, S3Areas, pickS3Bucket, s3KeyFor, type S3ToolContext } from "./s3-tool-context";

type Args = { bucket?: string; area?: S3Area; path: string; offset?: number };

/**
 * Reads one text object, a window at a time. Binary content is refused: it
 * belongs in the bot's files (`s3_download`), where the media tools read it.
 */
export default function s3ReadTool(context: S3ToolContext): HarnessTool<Args> {
    return {
        name: "s3_read",
        description: `Read a text object from an S3 bucket, about ${Math.round(AppData.BotFileReadMaxChars / 1000)}k characters at a time ("offset" for the next part). For a binary file (an image, a PDF) use s3_download to save it into your files first. ${S3AreaDescription}`,
        schema: z.object({
            bucket: z.string().max(100).optional(),
            area: z.enum(S3Areas).optional(),
            path: z.string().min(1).max(AppData.BotFilePathMaxChars),
            offset: z.number().int().min(0).optional(),
        }),
        run: async ({ args }) => {
            const row = pickS3Bucket({ context, name: args.bucket });
            const key = s3KeyFor({ context, area: args.area, path: args.path });
            const file = makeS3Client({ config: await grabS3BucketConfig({ row }), bucket: row.bucket! }).file(key);

            if (!(await file.exists())) return `There is no ${args.path} in ${row.bucket}.`;

            const bytes = new Uint8Array(await file.arrayBuffer());

            let text: string;

            try {
                text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
            } catch {
                return `${args.path} is binary (${formatBytes({ bytes: bytes.length })}). Save it into your files with s3_download and read it from there.`;
            }

            const offset = args.offset || 0;
            const part = text.slice(offset, offset + AppData.BotFileReadMaxChars);
            const next = offset + part.length;

            return `${part}${next < text.length ? `\n\n(Showing characters ${offset}-${next} of ${text.length}. Call again with offset ${next} for more.)` : ""}`;
        },
    };
}
