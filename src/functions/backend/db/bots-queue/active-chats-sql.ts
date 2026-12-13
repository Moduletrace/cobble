import followedSessionSql from "../bot-sessions/followed-session-sql";
import { AppData } from "@/src/data/app-data";
import workspacesSql from "@/src/utils/crew-access/workspaces-sql";
import type { CrewAccessParams, SqlCondition } from "@/src/utils/crew-access/types";

type Params = {
    bot_id: number | string;
    user_id: number | string;
    role: CrewAccessParams["role"];
    /**
     * The session on screen, which never lists itself.
     */
    exclude_session_id?: number | string | null;
};

/**
 * The SQL for the user's other conversations with the bot that have a run
 * open right now (a reply or a task, queued or working), one row per
 * session, newest run first. Only sessions the user follows
 * (`followedSessionSql`: no crew request's review, no silent hook's
 * thread) and only in workspaces they still work in. Each row carries the
 * session's newest open job, the processing one first, and its latest
 * step's text.
 */
export default function activeChatsSql({ bot_id, user_id, role, exclude_session_id }: Params): SqlCondition {
    const workspaces = workspacesSql({ role, user_id, alias: "w" });

    return {
        sql: `SELECT s.id AS session_id, s.workspace_id, w.name AS workspace_name,
                w.image_media_id AS workspace_image_media_id, s.title, s.status AS session_status,
                s.routine_id, s.hook_id, s.task_id,
                q.id AS job_id, q.kind AS job_kind, q.title AS job_title, q.status AS job_status,
                (SELECT u.text FROM bots_queue_updates u WHERE u.bots_queue_id = q.id
                    AND u.text IS NOT NULL ORDER BY u.id DESC LIMIT 1) AS step
            FROM bot_sessions s
            JOIN bots_queue q ON q.id = (
                SELECT q2.id FROM bots_queue q2
                WHERE q2.session_id = s.id AND q2.bot_id = s.bot_id
                    AND q2.status IN ('pending', 'processing')
                ORDER BY (q2.status = 'processing') DESC, q2.id DESC LIMIT 1
            )
            LEFT JOIN workspaces w ON w.id = s.workspace_id
            WHERE s.bot_id = ? AND s.user_id = ? AND s.id != ?
                AND ${followedSessionSql({ alias: "s" })}
                AND (s.workspace_id IS NULL OR (w.id IS NOT NULL AND ${workspaces.sql}))
            ORDER BY q.id DESC
            LIMIT ${AppData.BotActiveChatsShown}`,
        values: [Number(bot_id), Number(user_id), Number(exclude_session_id) || 0, ...workspaces.values],
    };
}
