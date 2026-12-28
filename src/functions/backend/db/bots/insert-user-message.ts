import type {
    BUN_SQLITE_COBBLE_BOT_MESSAGES,
    BUN_SQLITE_COBBLE_MEDIA,
    BunSQLiteTables,
} from "@/db/types/db";
import type { BotMessageWithAttachments } from "@/src/types";
import BunSQLite from "@moduletrace/bun-sqlite";
import adoptHookSession from "../bot-sessions/adopt-hook-session";
import mediaToAttachment from "./media-to-attachment";

type Params = {
    bot_id: number;
    /**
     * The session it goes in, and that session's workspace.
     */
    session_id: number;
    workspace_id?: number | null;
    text: string;
    /**
     * The message this one answers, quoted above it. Already checked to
     * be in the same conversation.
     */
    reply_to?: BUN_SQLITE_COBBLE_BOT_MESSAGES | null;
    /**
     * Files to attach, already checked to be the user's own
     * (`grabAttachableMedia`).
     */
    media?: BUN_SQLITE_COBBLE_MEDIA[];
    /**
     * Brings a crew request's outcome back to the bot that asked: stored on the
     * user's side (the bot answers it), shown as from the coordinator.
     */
    from_ask_id?: number;
    /**
     * Brings the coordinator's answer to a worker's install request back
     * to it, stored and shown like a crew request's outcome.
     */
    from_install_request_id?: number;
    /**
     * Brings how a worker's request to the coordinator ended back to it,
     * stored and shown like a crew request's outcome.
     */
    from_coordinator_request_id?: number;
    /**
     * Brings how a background process the bot started ended back to it:
     * stored on the user's side, shown as the app's report.
     */
    from_process_id?: number;
    /**
     * The composer's own id for the send, so the same message sent twice
     * (a lost answer, a retry) is recognised rather than stored again.
     */
    client_id?: string;
    /**
     * Plan mode was on when it was sent: its reply plans and inspects and
     * changes nothing. Kept on the message so Retry and Run again hold the
     * reply to the same read-only tools.
     */
    plan_mode?: boolean;
};

/**
 * Appends a user message (and its files) to a session and bumps its
 * activity. The session is named later, from its first exchange with the
 * bot (`nameBotSession`). Callers must check the bot and session belong to
 * the session user first.
 */
export default async function insertUserMessage({
    bot_id,
    session_id,
    workspace_id,
    text,
    reply_to,
    media = [],
    from_ask_id,
    from_install_request_id,
    from_coordinator_request_id,
    from_process_id,
    client_id,
    plan_mode,
}: Params): Promise<BotMessageWithAttachments> {
    const now = Date.now();

    /**
     * The user writing in a silent hook's thread makes it theirs before
     * anything is pushed: the message is theirs to see arrive, and their
     * conversation's, not the hook's runs'. A crew request's outcome and an
     * install request's answer ride the user's side of a conversation but
     * are not the user writing, so they leave the thread where it is.
     */
    if (!from_ask_id && !from_install_request_id && !from_coordinator_request_id && !from_process_id) {
        await adoptHookSession({ session_id });
    }

    const res = await BunSQLite.insert<
        BUN_SQLITE_COBBLE_BOT_MESSAGES,
        (typeof BunSQLiteTables)[number]
    >({
        table: "bot_messages",
        data: [
            {
                bot_id,
                session_id,
                workspace_id: workspace_id || undefined,
                author: "user",
                text,
                needs_you: 0,
                reply_to_message_id: reply_to?.id || undefined,
                from_ask_id,
                from_install_request_id,
                from_coordinator_request_id,
                from_process_id,
                client_id,
                plan_mode: plan_mode ? 1 : 0,
            },
        ],
    });

    const id = res.postInsertReturn?.insertId;

    if (!res.success || !id) {
        throw new Error(`Failed to save message: ${res.msg}`);
    }

    for (const file of media) {
        await BunSQLite.sql({
            sql: `INSERT INTO bot_message_media (created_at, updated_at, message_id, media_id) VALUES (?, ?, ?, ?)`,
            values: [now, now, id, file.id!],
        });
    }

    await BunSQLite.sql({
        sql: `UPDATE bot_sessions SET last_activity_at = ? WHERE id = ?`,
        values: [now, session_id],
    });

    return {
        id,
        bot_id,
        session_id,
        workspace_id: workspace_id || undefined,
        author: "user",
        text,
        needs_you: 0,
        reply_to_message_id: reply_to?.id || undefined,
        from_ask_id,
        from_install_request_id,
        from_coordinator_request_id,
        from_process_id,
        client_id,
        created_at: now,
        updated_at: now,
        attachments: media.map((file) => mediaToAttachment({ media: file })),
        reply_to: reply_to
            ? {
                  id: Number(reply_to.id),
                  author: reply_to.author == "bot" ? "bot" : "user",
                  text: reply_to.text || "",
              }
            : null,
    };
}
