import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_TASKS } from "@/db/types/db";
import { OpenTaskStatuses } from "@/src/dict/task-dict";
import type { TaskWithNames } from "@/src/types";
import botFaceSql from "@/src/utils/bot-face-sql";
import botTaskScopesSql from "@/src/utils/task-access/bot-task-scopes-sql";
import taskScopesSql from "@/src/utils/task-access/task-scopes-sql";
import type { SqlCondition } from "@/src/utils/task-access/types";
import grabCrewRole from "../access/grab-crew-role";

type Params = {
    /**
     * A user's own view (`taskScopesSql`): their bots and workspaces.
     */
    user_id?: number | string;
    /**
     * Or a bot run's view (`botTaskScopesSql`): its own and its
     * workspaces', or every task for the coordinator.
     */
    bot_id?: number | string;
    is_coordinator?: boolean;
    /**
     * The workspaces the bot is admin of (`grabBotRunPowers`).
     */
    admin_workspace_ids?: number[];
    /**
     * The workspace the run is in: with `bot_id`, only that workspace's
     * tasks are in reach (`botTaskScopesSql`).
     */
    workspace_id?: number | string | null;
    /**
     * Only the tasks this bot has (anywhere, unless narrowed).
     */
    only_bot_id?: number | string | null;
    /**
     * With `only_bot_id`: also the workspace-wide tasks (no bot) it reaches.
     */
    with_workspace_wide?: boolean;
    /**
     * Only one workspace's tasks.
     */
    only_workspace_id?: number | string | null;
    /**
     * Only tasks that live in a workspace (any), never a bot's own list.
     */
    in_workspaces?: boolean;
    /**
     * Only the tasks that are subtasks of this one, for a parent's detail.
     */
    only_parent_task_id?: number | string | null;
    /**
     * Only bots' own lists, outside any workspace.
     */
    own_list?: boolean;
    /**
     * Only these statuses; none for every one.
     */
    statuses?: string[];
    /**
     * Only the open ones (todo, doing, blocked, paused).
     */
    open_only?: boolean;
    limit?: number;
};

/**
 * Tasks with what a list shows beside them: the bot (its face as this user
 * sees it), the workspace and the newest note with the bot that wrote it. Open ones first, blocked
 * before doing before to do, then the oldest.
 */
export default async function grabTasks({
    user_id,
    bot_id,
    is_coordinator,
    admin_workspace_ids,
    workspace_id,
    only_bot_id,
    with_workspace_wide,
    only_workspace_id,
    in_workspaces,
    only_parent_task_id,
    own_list,
    statuses,
    open_only,
    limit,
}: Params): Promise<TaskWithNames[]> {
    const where: string[] = [];
    const values: (string | number)[] = [];

    if (user_id != null) {
        const access = taskScopesSql({ role: await grabCrewRole({ user_id }), user_id });
        where.push(access.sql);
        values.push(...access.values);
    } else if (bot_id != null) {
        const access = botTaskScopesSql({ bot_id, is_coordinator: Boolean(is_coordinator), admin_workspace_ids, workspace_id });
        where.push(access.sql);
        values.push(...access.values);
    }

    if (only_bot_id) {
        where.push(with_workspace_wide ? `(t.bot_id = ? OR (t.bot_id IS NULL AND t.workspace_id IS NOT NULL))` : `t.bot_id = ?`);
        values.push(Number(only_bot_id));
    }

    if (own_list) {
        where.push(`t.workspace_id IS NULL`);
    }

    if (in_workspaces) {
        where.push(`t.workspace_id IS NOT NULL`);
    }

    if (only_workspace_id) {
        where.push(`t.workspace_id = ?`);
        values.push(Number(only_workspace_id));
    }

    if (only_parent_task_id) {
        where.push(`t.parent_task_id = ?`);
        values.push(Number(only_parent_task_id));
    }

    const wanted = open_only ? [...OpenTaskStatuses] : statuses?.length ? statuses : null;

    if (wanted) {
        where.push(`t.status IN (${wanted.map(() => "?").join(", ")})`);
        values.push(...wanted);
    }

    const face = botFaceSql({ user_id: user_id || 0, alias: "b", prefix: "bot_" });

    const res = await BunSQLite.sql<TaskWithNames>({
        sql: `SELECT t.*, b.name AS bot_name, b.kind AS bot_kind, b.hue AS bot_hue, b.color AS bot_color, b.stone AS bot_stone,
                b.image_media_id AS bot_image_media_id, ${face.sql}, w.name AS workspace_name, w.image_media_id AS workspace_image_media_id,
                p.title AS parent_title,
                (SELECT COUNT(*) FROM tasks st WHERE st.parent_task_id = t.id) AS subtask_count,
                (SELECT COUNT(*) FROM tasks st WHERE st.parent_task_id = t.id AND st.status IN (${OpenTaskStatuses.map(() => "?").join(", ")})) AS subtask_open_count,
                (SELECT n.text FROM task_notes n WHERE n.task_id = t.id ORDER BY n.id DESC LIMIT 1) AS latest_note,
                (SELECT CASE WHEN n.author = 'user' THEN NULL ELSE COALESCE(nb.name, 'Bot ' || n.bot_id) END
                    FROM task_notes n LEFT JOIN bots nb ON nb.id = n.bot_id
                    WHERE n.task_id = t.id ORDER BY n.id DESC LIMIT 1) AS latest_note_by,
                (SELECT COUNT(*) FROM task_media tm WHERE tm.task_id = t.id) AS media_count
            FROM tasks t
            LEFT JOIN bots b ON b.id = t.bot_id
            LEFT JOIN workspaces w ON w.id = t.workspace_id
            LEFT JOIN tasks p ON p.id = t.parent_task_id
            ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
            ORDER BY CASE t.status WHEN 'blocked' THEN 0 WHEN 'doing' THEN 1 WHEN 'todo' THEN 2 WHEN 'paused' THEN 3 WHEN 'done' THEN 4 ELSE 5 END,
                t.updated_at DESC, t.id DESC
            ${limit ? `LIMIT ${Number(limit)}` : ""}`,
        values: [...face.values, ...OpenTaskStatuses, ...values],
    });

    return res.payload || [];
}
