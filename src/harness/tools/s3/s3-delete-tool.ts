import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import type { S3Area } from "@/src/dict/s3-dict";
import grabS3BucketConfig from "@/src/functions/backend/db/s3-buckets/grab-s3-bucket-config";
import makeS3Client from "@/src/functions/backend/s3/make-s3-client";
import type { HarnessTool } from "../../types";
import { S3AreaDescription, S3Areas, pickS3Bucket, s3KeyFor, type S3ToolContext } from "./s3-tool-context";

type Args = { bucket?: string; area?: S3Area; path: string };

/**
 * Deletes one object. There is no undo (buckets here keep no versions), so
 * the description says to do it only for what the user asked.
 */
export default function s3DeleteTool(context: S3ToolContext): HarnessTool<Args> {
    return {
        name: "s3_delete",
        description: `Delete one object from an S3 bucket. It can't be undone: do it only when the user asked for that object to go. ${S3AreaDescription}`,
        schema: z.object({
            bucket: z.string().max(100).optional(),
            area: z.enum(S3Areas).optional(),
            path: z.string().min(1).max(AppData.BotFilePathMaxChars),
        }),
        run: async ({ args }) => {
            const row = pickS3Bucket({ context, name: args.bucket });
            const key = s3KeyFor({ context, area: args.area, path: args.path });
            const file = makeS3Client({ config: await grabS3BucketConfig({ row }), bucket: row.bucket! }).file(key);

            if (!(await file.exists())) return `There is no ${args.path} in ${row.bucket}.`;

            await file.delete();

            return `Deleted ${args.path} from ${row.bucket}.`;
        },
    };
}
