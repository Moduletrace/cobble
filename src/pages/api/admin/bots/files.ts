import userAuth from "@/src/functions/backend/auth/user-auth";
import botFileToPublic from "@/src/functions/backend/db/bot-files/bot-file-to-public";
import grabBotFile from "@/src/functions/backend/db/bot-files/grab-bot-file";
import grabBotFileScope from "@/src/functions/backend/db/bot-files/grab-bot-file-scope";
import userReachesFileScope from "@/src/functions/backend/db/bot-files/user-reaches-file-scope";
import grabBotFileQuotaBytes, {
    grabBotFileQuotaMb,
} from "@/src/functions/backend/db/bot-files/grab-bot-file-quota-bytes";
import grabStorageUsage from "@/src/functions/backend/db/bot-files/grab-storage-usage";
import listBotFiles, { listBotFolders } from "@/src/functions/backend/db/bot-files/list-bot-files";
import grabMediaById from "@/src/functions/backend/db/media/grab-media-by-id";
import mediaToAttachment from "@/src/functions/backend/db/bots/media-to-attachment";
import grabMessageMediaConversations from "@/src/functions/backend/db/bots/grab-message-media-conversations";
import grabUserBot from "@/src/functions/backend/db/bots/grab-user-bot";
import grabUserWorkspace from "@/src/functions/backend/db/workspaces/grab-user-workspace";
import type { BotFileScopesPayload } from "@/src/types";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { BotFileScope } from "@/src/dict/bot-file-dict";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * A conversation's files: the bot's own, or a workspace's shared ones.
 * `?file_id=` returns one (for a message's file chip), else a folder's
 * files. Only a user who reaches the bot or workspace sees them.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<BotFileScopesPayload>> = async ({
    req,
}) => {
    try {
        if (req.method != "GET") {
            return { success: false, msg: `Method not allowed` };
        }

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        const url = new URL(req.url);
        const bot_id = Number(url.searchParams.get("bot_id"));
        const workspace_id = Number(url.searchParams.get("workspace_id"));
        const file_id = Number(url.searchParams.get("file_id"));
        const media_id = Number(url.searchParams.get("media_id"));
        const folder = url.searchParams.get("folder") || "";
        const search = url.searchParams.get("search") || "";

        const scope: { scope: BotFileScope; owner_id: number } | null = workspace_id
            ? (await grabUserWorkspace({ workspace_id, user_id: user.id }))
                ? { scope: "workspace", owner_id: workspace_id }
                : null
            : bot_id
              ? (await grabUserBot({ bot_id, user_id: user.id }))
                  ? { scope: "bot", owner_id: bot_id }
                  : null
              : null;

        if (!scope) {
            return { success: false, msg: `Not found.` };
        }

        const scopes = [scope];

        if (file_id || media_id) {
            /**
             * A workspace run saves to the bot's own folder by default
             * (`grabStorageScopes`, own first), so a chip in a workspace
             * conversation looks there too, for a user who reaches that bot
             * (the same reach `grabBotFileMedia` checks before the bytes).
             */
            const file_scopes =
                scope.scope == "workspace" && bot_id && (await grabUserBot({ bot_id, user_id: user.id }))
                    ? [...scopes, { scope: "bot" as const, owner_id: bot_id }]
                    : scopes;
            /**
             * A file from another bot's folder (an answer passed on from a
             * request names the asked bot's file) opens for a user who
             * reaches that folder, as its bytes do (`grabBotFileMedia`).
             */
            let file = await grabBotFile({ scopes: file_scopes, file_id: file_id || undefined, media_id: media_id || undefined });

            if (!file?.id) {
                const elsewhere = await grabBotFileScope({ file_id: file_id || undefined, media_id: media_id || undefined });

                if (elsewhere && (await userReachesFileScope({ ...elsewhere, user_id: user.id }))) {
                    file = await grabBotFile({ scopes: [elsewhere], file_id: file_id || undefined, media_id: media_id || undefined });
                }
            }

            if (!file?.id && media_id && !file_id) {
                /**
                 * A `[media:]` pill names the message's own attachment, whose
                 * bytes sit in `media`, not the copy in the bot's files made
                 * after the send (`storeChatAttachments`, which has its own
                 * media row) - and that copy may not exist yet when the thread
                 * first reads. Resolve through the conversation it was sent in
                 * instead, which the user must reach: the workspace when it
                 * was sent in one, else the bot's own chat
                 * (`grabUserWorkspace`/`grabUserBot`, the same reach as the
                 * scope above).
                 */
                const conversations = await grabMessageMediaConversations({ media_id });
                const reachable = await Promise.any(
                    conversations.map(async ({ bot_id: conv_bot, workspace_id: conv_ws }) => {
                        if (conv_ws) {
                            if (await grabUserWorkspace({ workspace_id: conv_ws, user_id: user.id })) return true;
                        } else if (conv_bot && (await grabUserBot({ bot_id: conv_bot, user_id: user.id }))) {
                            return true;
                        }
                        throw new Error("unreachable");
                    }),
                ).catch(() => false);

                if (reachable) {
                    const media = await grabMediaById({ media_id });

                    if (media) {
                        const attachment = mediaToAttachment({ media });

                        return {
                            success: true,
                            singleRes: {
                                files: [
                                    {
                                        id: attachment.id,
                                        media_id: attachment.id,
                                        name: attachment.name,
                                        path: attachment.full_path || "",
                                        size: attachment.size || 0,
                                        media_type: attachment.media_type,
                                        purpose: "upload",
                                        scope: "bot",
                                        owner_id: 0,
                                        created_at: 0,
                                        url: attachment.url,
                                        thumbnail_url: attachment.thumbnail_url,
                                        full_path: attachment.full_path || "",
                                    },
                                ],
                                folders: [],
                                usage: { bytes: 0, files: 0 },
                                quota_bytes: 0,
                                quota_mb: 0,
                            },
                        };
                    }
                }
            }

        if (!file?.id) return { success: false, msg: `Not found.` };

            return {
                success: true,
                singleRes: {
                    files: [botFileToPublic({ file })],
                    folders: [],
                    usage: { bytes: 0, files: 0 },
                    quota_bytes: 0,
                    quota_mb: 0,
                },
            };
        }

        const [files, folders, usage, quota_bytes, quota_mb] = await Promise.all([
            listBotFiles({ scopes, folder, search }),
            listBotFolders({ scopes }),
            grabStorageUsage(scope),
            grabBotFileQuotaBytes(),
            grabBotFileQuotaMb(),
        ]);

        return {
            success: true,
            singleRes: {
                files: files.map((file) => botFileToPublic({ file })),
                folders,
                usage,
                quota_bytes,
                quota_mb,
            },
        };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
