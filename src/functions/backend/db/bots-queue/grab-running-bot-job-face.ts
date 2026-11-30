import BunSQLite from "@moduletrace/bun-sqlite";
import type { BotFace } from "@/src/dict/bot-dict";
import { BotReplyJobTitle } from "@/src/dict/bot-queue-dict";
import taskStatusLine from "@/src/utils/task-status-line";
import followedSessionSql from "../bot-sessions/followed-session-sql";

type Params = {
    bot_id: number | string;
    /**
     * Only jobs in this user's conversations.
     */
    user_id: number | string;
};

/**
 * The face a bot should show one user while other jobs for them are
 * still running: thinking while a reply runs (it's short, and its chat
 * needs the row), else working on a task (in its workspace, if it runs in
 * one), with the workspace of that job's conversation. Null when none is running. Work in a crew request's hidden session
 * or a silent hook's thread never counts: it shows there, never on the face.
 */
export default async function grabRunningBotJobFace({
    bot_id,
    user_id,
}: Params): Promise<{ face: BotFace; status_line: string; workspace_id: number | null } | null> {
    const jobs = (
        await BunSQLite.sql<{ kind: string; workspace_id: number | null; workspace_name: string | null }>({
            sql: `SELECT q.kind, q.workspace_id, w.name AS workspace_name FROM bots_queue q
                LEFT JOIN workspaces w ON w.id = q.workspace_id
                WHERE q.bot_id = ? AND q.status = 'processing'
                AND q.session_id IN (SELECT id FROM bot_sessions WHERE user_id = ? AND ${followedSessionSql()})
                ORDER BY q.id`,
            values: [bot_id, user_id],
        })
    ).payload || [];

    const reply = jobs.find((job) => job.kind == "reply");

    if (reply) {
        return { face: "working", status_line: BotReplyJobTitle, workspace_id: Number(reply.workspace_id) || null };
    }

    const task = jobs.find((job) => job.kind == "task");

    if (task) {
        return {
            face: "working",
            status_line: taskStatusLine({ workspace_name: task.workspace_name }),
            workspace_id: Number(task.workspace_id) || null,
        };
    }

    return null;
}
