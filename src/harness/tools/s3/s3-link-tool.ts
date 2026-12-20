import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import type { S3Area } from "@/src/dict/s3-dict";
import grabS3BucketConfig from "@/src/functions/backend/db/s3-buckets/grab-s3-bucket-config";
import makeS3Client from "@/src/functions/backend/s3/make-s3-client";
import type { HarnessTool } from "../../types";
import { S3AreaDescription, S3Areas, pickS3Bucket, s3KeyFor, type S3ToolContext } from "./s3-tool-context";

type Args = { bucket?: string; area?: S3Area; path: string; minutes?: number };

/**
 * A time-limited download link for one object, for the user to open or to
 * hand to someone. Anyone holding it can read that object until it ends.
 */
export default function s3LinkTool(context: S3ToolContext): HarnessTool<Args> {
    return {
        name: "s3_link",
        description: `Make a temporary download link for one S3 object (${AppData.S3LinkDefaultMinutes} minutes unless you say otherwise, at most ${AppData.S3LinkMaxMinutes}). Anyone with the link can download that object until it expires, so share it only where the user wants. ${S3AreaDescription}`,
        schema: z.object({
            bucket: z.string().max(100).optional(),
            area: z.enum(S3Areas).optional(),
            path: z.string().min(1).max(AppData.BotFilePathMaxChars),
            minutes: z.number().int().min(1).max(AppData.S3LinkMaxMinutes).optional(),
        }),
        run: async ({ args }) => {
            const row = pickS3Bucket({ context, name: args.bucket });
            const key = s3KeyFor({ context, area: args.area, path: args.path });
            const file = makeS3Client({ config: await grabS3BucketConfig({ row }), bucket: row.bucket! }).file(key);

            if (!(await file.exists())) return `There is no ${args.path} in ${row.bucket}.`;

            const minutes = args.minutes || AppData.S3LinkDefaultMinutes;

            return `${file.presign({ method: "GET", expiresIn: minutes * 60 })}\n\nThis link works for ${minutes} minutes.`;
        },
    };
}
