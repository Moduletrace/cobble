import type { BUN_SQLITE_COBBLE_BOTS } from "@/db/types/db";
import grabBotS3Buckets from "@/src/functions/backend/db/s3-buckets/grab-bot-s3-buckets";
import type { StorageScope } from "@/src/utils/storage-access";
import type { HarnessTool } from "../../types";
import listS3BucketsTool from "./list-s3-buckets-tool";
import s3DeleteTool from "./s3-delete-tool";
import s3DownloadTool from "./s3-download-tool";
import s3LinkTool from "./s3-link-tool";
import s3ListTool from "./s3-list-tool";
import s3ReadTool from "./s3-read-tool";
import type { S3ToolContext } from "./s3-tool-context";
import s3WriteTool from "./s3-write-tool";

type Params = {
    bot: Pick<BUN_SQLITE_COBBLE_BOTS, "id" | "kind">;
    user_id: number | string;
    workspace_id?: number | string | null;
    scopes: StorageScope[];
};

/**
 * The S3 tools, only for a run that reaches a bucket (`grabBotS3Buckets`:
 * the ones given to the bot, to its workspace, or all of them for the
 * coordinator). A run with none gets no S3 tools, so nothing offers what
 * would only fail.
 */
export default async function grabS3Tools({ bot, user_id, workspace_id, scopes }: Params): Promise<HarnessTool[]> {
    const buckets = await grabBotS3Buckets({ bot_id: bot.id || 0, workspace_id });

    if (!buckets.length) return [];

    const context: S3ToolContext = {
        user_id,
        bot_id: bot.id || 0,
        workspace_id,
        is_coordinator: bot.kind == "coordinator",
        buckets,
        scopes,
    };

    return [
        listS3BucketsTool(context),
        s3ListTool(context),
        s3ReadTool(context),
        s3WriteTool(context),
        s3DownloadTool(context),
        s3DeleteTool(context),
        s3LinkTool(context),
    ];
}
