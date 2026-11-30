import { useEffect, useState } from "react";
import type { BUN_SQLITE_COBBLE_BOT_MESSAGES, BUN_SQLITE_COBBLE_BOTS } from "@/db/types/db";
import { LiveCrewRefreshedEvent } from "@/src/functions/frontend/announce-live-crew";
import type {
    BotCreatedData,
    BotRemovedData,
    BotUpdatedData,
    BotWithLastMessage,
    LiveCrewRefreshedDetail,
} from "@/src/types";
import useServerEvent from "./use-server-event";

type Params = {
    bots: BotWithLastMessage[];
    /**
     * The conversation open now: its new messages don't count as unread.
     */
    open_bot_id?: number;
    /**
     * Whose conversations the list shows: a workspace's, or (null) the
     * bots' own chats. Messages elsewhere leave the list alone.
     */
    workspace_id?: number | null;
};

/**
 * The crew, kept current from server pushes: faces and status lines,
 * latest messages, and unread for conversations that aren't open. A task
 * step's push never reaches a page that was in the background, so the
 * whole list is also read again when the user comes back
 * (`cobble:live-crew-refreshed`).
 */
export default function useLiveBots({ bots, open_bot_id, workspace_id = null }: Params) {
    const [live, setLive] = useState(bots);

    useServerEvent({
        event: "server:bot-created",
        onData: (data: BotCreatedData) => {
            /**
             * In a workspace only its own crew is listed; outside one, the
             * bots in the user's own chat (a member doesn't get a bot that
             * only joined a workspace).
             */
            const here = workspace_id
                ? data.workspace_ids.includes(Number(workspace_id))
                : data.in_own_chat;

            if (!here) return;

            setLive((prev) => {
                if (prev.some((bot) => bot.id == data.bot.id)) return prev;

                /** The coordinator stays pinned first; a new worker is the latest. */
                const first_worker = prev.findIndex((bot) => bot.kind != "coordinator");
                const at = first_worker < 0 ? prev.length : first_worker;

                return [...prev.slice(0, at), data.bot, ...prev.slice(at)];
            });
        },
    });

    useServerEvent({
        event: "server:bot-removed",
        onData: (data: BotRemovedData) =>
            setLive((prev) => prev.filter((bot) => bot.id != data.bot_id)),
    });

    useServerEvent({
        event: "server:bot-updated",
        onData: (data: BotUpdatedData) =>
            setLive((prev) => {
                /**
                 * A membership change says which workspaces the bot is in
                 * now; a workspace's crew drops it when it left.
                 */
                if (
                    workspace_id &&
                    data.workspace_ids &&
                    !data.workspace_ids.includes(Number(workspace_id))
                ) {
                    return prev.filter((bot) => bot.id != data.id);
                }

                return prev.map((bot) =>
                    bot.id == data.id
                        ? {
                              ...bot,
                              face: data.face,
                              status_line: data.status_line,
                              /**
                               * The chat the face came from, where the
                               * coordinator's Crew tab links the bot.
                               */
                              ...(data.face_workspace_id !== undefined
                                  ? { face_workspace_id: data.face_workspace_id }
                                  : {}),
                              ...(data.color !== undefined
                                  ? { color: data.color || undefined }
                                  : {}),
                              ...(data.stone !== undefined
                                  ? {
                                        stone: (data.stone || "") as BUN_SQLITE_COBBLE_BOTS["stone"],
                                    }
                                  : {}),
                              /**
                               * A picture the bot just set: its stone is
                               * replaced by it without a reload.
                               */
                              ...(data.image_media_id !== undefined
                                  ? { image_media_id: data.image_media_id || undefined }
                                  : {}),
                              /**
                               * Made this workspace's admin, or no longer.
                               */
                              ...(workspace_id && data.admin_workspace_ids
                                  ? { is_admin: data.admin_workspace_ids.includes(Number(workspace_id)) }
                                  : {}),
                          }
                        : bot,
                );
            }),
    });

    useServerEvent({
        event: "server:bot-message",
        onData: (message: BUN_SQLITE_COBBLE_BOT_MESSAGES) => {
            if ((message.workspace_id || null) != workspace_id) return;

            setLive((prev) =>
                prev.map((bot) =>
                    bot.id == message.bot_id
                        ? {
                              ...bot,
                              last_message_text: message.text,
                              last_message_at: Number(message.created_at) || Date.now(),
                              unread:
                                  message.author == "bot" && bot.id != open_bot_id
                                      ? 1
                                      : bot.unread,
                          }
                        : bot,
                ),
            );
        },
    });

    useEffect(() => {
        const onRefresh = (event: Event) => {
            const detail = (event as CustomEvent<LiveCrewRefreshedDetail>).detail;

            if (!detail) return;

            /**
             * The list read for another place: this one keeps what it has.
             */
            if ((detail.workspace_id || null) != (workspace_id ? Number(workspace_id) : null)) {
                return;
            }

            setLive(
                detail.bots.map((bot) =>
                    bot.id == open_bot_id ? { ...bot, unread: 0 } : bot,
                ),
            );
        };

        window.addEventListener(LiveCrewRefreshedEvent, onRefresh);

        return () => window.removeEventListener(LiveCrewRefreshedEvent, onRefresh);
    }, [workspace_id, open_bot_id]);

    return live;
}