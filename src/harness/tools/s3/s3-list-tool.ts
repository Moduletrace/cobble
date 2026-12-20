import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import { S3BackupPrefix, type S3Area } from "@/src/dict/s3-dict";
import grabS3BucketConfig from "@/src/functions/backend/db/s3-buckets/grab-s3-bucket-config";
import listS3Objects from "@/src/functions/backend/s3/list-s3-objects";
import type { HarnessTool } from "../../types";
import { formatBytes } from "../storage/storage-tool-context";
import { S3AreaDescription, S3Areas, pickS3Bucket, s3KeyFor, type S3ToolContext } from "./s3-tool-context";

type Args = { bucket?: string; area?: S3Area; prefix?: string; folders?: boolean };

/**
 * Lists what is under a folder of a bucket. Keys come back relative to the
 * area, the way the other s3 tools take them.
 */
export default function s3ListTool(context: S3ToolContext): HarnessTool<Args> {
    return {
        name: "s3_list",
        description: `List the objects in an S3 bucket under a folder ("prefix"), newest first within what is returned: at most ${AppData.S3ToolListMax}. "folders" groups what is deeper into folders. ${S3AreaDescription}`,
        schema: z.object({
            bucket: z.string().max(100).optional().describe(`A bucket name from list_s3_buckets; the primary one if left out`),
            area: z.enum(S3Areas).optional(),
            prefix: z.string().max(500).optional(),
            folders: z.boolean().optional(),
        }),
        run: async ({ args }) => {
            const row = pickS3Bucket({ context, name: args.bucket });
            const area = args.area || "own";
            const prefix = s3KeyFor({ context, area, path: args.prefix });
            const base = s3KeyFor({ context, area });

            const { objects, folders, truncated } = await listS3Objects({
                config: await grabS3BucketConfig({ row }),
                bucket: row.bucket!,
                prefix,
                limit: AppData.S3ToolListMax,
                delimiter: args.folders ? "/" : undefined,
            });

            const shown = objects.filter((object) => !object.key.startsWith(S3BackupPrefix));
            const dirs = folders.filter((folder) => !folder.startsWith(S3BackupPrefix));

            if (!shown.length && !dirs.length) return `Nothing under "${args.prefix || ""}" in ${row.bucket}.`;

            const lines = [
                ...dirs.map((folder) => `- ${folder.slice(base.length)} (folder)`),
                ...shown.map((object) => `- ${object.key.slice(base.length)} - ${formatBytes({ bytes: object.size })}`),
            ];

            return `${row.bucket}, ${area}:\n${lines.join("\n")}${truncated ? `\n(Showing the first ${AppData.S3ToolListMax}. Narrow it with "prefix".)` : ""}`;
        },
    };
}
