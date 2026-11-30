import BunSQLite from "@moduletrace/bun-sqlite";
import type { BotFace } from "@/src/dict/bot-dict";

type Params = {
    bot_id: number | string;
    /**
     * The user who sees it: the one whose conversation the job is in.
     */
    user_id: number | string;
    face: BotFace;
    status_line?: string;
    /**
     * The workspace of the conversation the job is in, null for the bot's
     * own chat: where the coordinator's Crew list links a bot that needs
     * the user or is working.
     */
    workspace_id?: number | string | null;
};

export type BotFaceChange = {
    id: number;
    user_id: number;
    face: BotFace;
    status_line: string;
    workspace_id: number | null;
};

/**
 * Sets a bot's face (its status) and status line as one user sees it
 * (`bot_user_faces`). Other users keep their own. Callers must check the
 * bot first. A face set without `workspace_id` reads as the bot's own chat.
 */
export default async function setBotFace({
    bot_id,
    user_id,
    face,
    status_line = "",
    workspace_id = null,
}: Params): Promise<BotFaceChange> {
    const now = Date.now();
    const place = Number(workspace_id) || null;

    await BunSQLite.sql({
        sql: `INSERT INTO bot_user_faces (created_at, updated_at, bot_id, user_id, face, status_line, workspace_id)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(bot_id, user_id) DO UPDATE SET face = excluded.face, status_line = excluded.status_line, workspace_id = excluded.workspace_id, updated_at = excluded.updated_at`,
        values: [now, now, bot_id, user_id, face, status_line, place],
    });

    return { id: Number(bot_id), user_id: Number(user_id), face, status_line, workspace_id: place };
}
