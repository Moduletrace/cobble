import { z } from "zod";
import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_WORKSPACES } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import { type TaskStatus, TaskStatusValues } from "@/src/dict/task-dict";
import grabRunTask from "@/src/functions/backend/db/tasks/grab-run-task";
import grabTaskNotes from "@/src/functions/backend/db/tasks/grab-task-notes";
import grabTasks from "@/src/functions/backend/db/tasks/grab-tasks";
import grabTaskMedia from "@/src/functions/backend/db/tasks/grab-task-media";
import grabTaskRow from "@/src/functions/backend/db/tasks/grab-task-scope";
import describeTaskLog from "./describe-task-log";
import type { HarnessTool } from "../../../types";

type Params = {
    bot_id: number | string;
    user_id: number | string;
    is_coordinator: boolean;
    /**
     * The workspaces the bot is admin of (`grabBotRunPowers`).
     */
    admin_workspace_ids?: number[];
    /**
     * The workspace the run is in, if any.
     */
    workspace_id?: number | string | null;
    /**
     * Called with each task the run worked on through this tool, so the
     * message it posts links to it (\`bot_messages.task_ids\`).
     */
    onTask?: (params: { task_id: number }) => void;
};

type Args = {
    task_id?: number;
    scope?: "mine" | "own" | "workspace" | "all";
    workspace_id?: number;
    status?: TaskStatus;
    open_only?: boolean;
};

/**
 * Lets a bot read the tasks it can work on: its own (its list and what it
 * has in workspaces), the workspace-wide ones in its workspaces, every task
 * of a workspace it's admin of, or for the coordinator the whole install.
 * Used both to plan work and to remind the user of what's pending. With
 * `task_id`, one task with its brief and whole log (who did what, when).
 */
export default function listTasksTool({ bot_id, user_id, is_coordinator, admin_workspace_ids, workspace_id, onTask }: Params): HarnessTool<Args> {
    return {
        name: "list_tasks",
        description: `List tasks: yours (your own list and the ones you have in workspaces), the ones in ${workspace_id ? "this workspace" : "a workspace"}, or ${is_coordinator ? "every task in the install" : "every task you can reach (yours, the workspace-wide ones in your workspaces, and as a workspace's admin every task there)"}.${workspace_id ? " You are working in a workspace, so only its tasks are in reach: never another workspace's, nor your own list outside it." : " You are not in a workspace, so the list mixes your own list with tasks that live in workspaces: each line says which. A workspace's task belongs to that workspace (its context, instructions and files), so name its workspace when you mention it and never present it as your own list."} Each line is its id, status, title, where it lives and whose it is, its files and its latest note with who wrote it. Open ones come first (blocked, then doing, then to do, then paused). Use it to plan work, and to check what's still pending when the user says hello or asks what's next. A workspace-wide task is worked on by every bot in its workspace: before you work on one, read it with task_id to see its brief and its whole log (which bot did what, and when), so you pick up where the others left off instead of redoing their part.`,
        schema: z.object({
            task_id: z
                .number()
                .int()
                .optional()
                .describe(`Read one task instead: its brief and its whole log, each note with the bot (or user) that wrote it and when.`),
            scope: z
                .enum(["mine", "own", "workspace", "all"])
                .optional()
                .describe(
                    workspace_id
                        ? `"mine" for the tasks you have in this workspace (not the workspace-wide ones), "workspace" or "all" for every task of this workspace you reach. Defaults to "all".`
                        : `"mine" for the tasks you have (your own list and in workspaces; not the workspace-wide ones), "own" for your own list alone (outside every workspace), "workspace" for the tasks that live in workspaces (narrow to one with workspace_id), "all" for everything you reach. Defaults to "all".`,
                ),
            workspace_id: z
                .number()
                .int()
                .optional()
                .describe(
                    workspace_id
                        ? `Ignored: you are in a workspace, so only its tasks are listed.`
                        : `Only this workspace's tasks (from a [workspace:ID] ref), within what you reach.`,
                ),
            status: z.enum(TaskStatusValues).optional(),
            open_only: z
                .boolean()
                .optional()
                .describe(`Only the open ones (to do, doing, blocked, paused). Defaults to false.`),
        }),
        run: async ({ args }) => {
            if (args.task_id) {
                const task = await grabRunTask({ task_id: args.task_id, bot_id, is_coordinator, admin_workspace_ids, workspace_id });

                onTask?.({ task_id: Number(task.id) });

                const [notes, files, parts] = await Promise.all([
                    grabTaskNotes({ task_id: task.id! }),
                    grabTaskMedia({ task_id: task.id! }),
                    grabTasks({ bot_id, is_coordinator, admin_workspace_ids, workspace_id, only_parent_task_id: task.id! }),
                ]);

                const parent = task.parent_task_id ? await grabTaskRow({ task_id: task.parent_task_id }) : null;
                const names = await grabWorkspaceNames({ workspace_ids: task.workspace_id ? [Number(task.workspace_id)] : [] });

                return describeTaskLog({
                    workspace_name: task.workspace_id ? names.get(Number(task.workspace_id)) : null,
                    run_workspace_id: workspace_id,
                    task: parent ? { ...task, parent_title: parent.title } : task,
                    notes,
                    files,
                    parts,
                    bot_id,
                });
            }

            const scope = args.scope || "all";
            /**
             * In a workspace the run reaches only it; outside one, a
             * workspace the bot names narrows the list (still inside its
             * reach, which `grabTasks` applies first).
             */
            const only_workspace_id = workspace_id ? Number(workspace_id) : args.workspace_id || undefined;

            const tasks = await grabTasks({
                bot_id,
                is_coordinator,
                admin_workspace_ids,
                workspace_id,
                only_bot_id: scope == "mine" || scope == "own" ? Number(bot_id) : undefined,
                own_list: !workspace_id && scope == "own",
                in_workspaces: !workspace_id && scope == "workspace",
                only_workspace_id,
                statuses: args.status ? [args.status] : undefined,
                open_only: args.open_only || false,
                limit: AppData.TaskListToolLimit,
            });

            if (!tasks.length) {
                return args.open_only
                    ? `No open tasks${args.status ? ` with that status` : ""} here. Finished and cancelled ones aren't listed with open_only: list without it before saying a task is gone.`
                    : `No tasks${args.status ? ` with that status` : ""}.`;
            }

            const names = await grabWorkspaceNames({
                workspace_ids: tasks.map((task) => Number(task.workspace_id || 0)).filter(Boolean),
            });

            return tasks
                .map((task) => {
                    const mine = Number(task.bot_id || 0) == Number(bot_id);
                    const who = task.bot_id ? (mine ? "yours" : task.bot_name || `bot ${task.bot_id}`) : "workspace-wide, every bot there";
                    const name = names.get(Number(task.workspace_id));
                    const where = task.workspace_id
                        ? `in [workspace:${task.workspace_id}]${name ? ` (the workspace "${name}")` : ""}, ${who}`
                        : mine
                          ? "on your own list"
                          : `on ${who}'s own list`;
                    const bits = [
                        `#${task.id}`,
                        `[${task.status}]`,
                        task.title,
                        `(${where})`,
                        task.parent_task_id
                            ? `a subtask of #${task.parent_task_id}`
                            : task.workspace_id && !task.bot_id && Number(task.subtask_open_count || 0)
                              ? `split into ${task.subtask_count} subtasks, ${task.subtask_open_count} still open`
                              : "",
                        Number(task.media_count || 0) ? `${task.media_count} file(s)` : "",
                        task.status == "blocked" && task.blocked_reason ? `blocked: ${task.blocked_reason}` : "",
                        task.latest_note
                            ? `latest${task.latest_note_by ? ` by ${task.latest_note_by}` : " by the user"}: ${oneLine({ text: task.latest_note })}`
                            : "",
                    ];

                    return `- ${bits.filter(Boolean).join(" ")}`;
                })
                .join("\n");
        },
    };
}

/**
 * A note or reason on one line, so a list stays a list.
 */
function oneLine({ text }: { text: string }) {
    return String(text).replace(/\s+/g, " ").trim().slice(0, 160);
}

async function grabWorkspaceNames({ workspace_ids }: { workspace_ids: number[] }) {
    const names = new Map<number, string>();

    if (!workspace_ids.length) return names;

    const res = await BunSQLite.sql<BUN_SQLITE_COBBLE_WORKSPACES>({
        sql: `SELECT id, name FROM workspaces WHERE id IN (${workspace_ids.map(() => "?").join(", ")})`,
        values: workspace_ids,
    });

    for (const workspace of res.payload || []) {
        if (workspace.id) names.set(Number(workspace.id), workspace.name || `workspace ${workspace.id}`);
    }

    return names;
}
