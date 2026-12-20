import { z } from "zod";
import type { HarnessTool } from "../../types";
import type { S3ToolContext } from "./s3-tool-context";

/**
 * The buckets the run may use.
 */
export default function listS3BucketsTool(context: S3ToolContext): HarnessTool<Record<string, never>> {
    return {
        name: "list_s3_buckets",
        description: `List the S3 buckets you may keep files in: the bucket name, the service and which one is the primary (used when you name none). Use s3_list, s3_read, s3_write, s3_download, s3_delete and s3_link with them.`,
        schema: z.object({}),
        run: async () =>
            context.buckets
                .map(
                    (bucket) =>
                        `- ${bucket.bucket} (${bucket.title || bucket.bucket}, ${bucket.provider})${bucket.is_primary ? " - primary" : ""}`,
                )
                .join("\n"),
    };
}
