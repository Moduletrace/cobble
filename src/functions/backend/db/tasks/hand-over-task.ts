import type { BUN_SQLITE_COBBLE_TASKS } from "@/db/types/db";
import pushBotNotice from "@/src/bots-queue/push-bot-notice";
import AppError from "@/src/utils/app-error";
import handOverPlace from "@/src/utils/hand-over-place";
import grabUserConversation from "../bot-sessions/grab-user-conversation";
import ensureBotSession from "../bot-sessions/ensure-bot-session";
import startHandOverRun from "../asks/start-hand-over-run";
import grabOpenHandOverRun from "../bots-queue/grab-open-hand-over-run";
import grabBotById from "../bots/grab-bot-by-id";
import insertBotMessage from "../bots/insert-bot-message";
import grabBotComputers from "../computers/grab-bot-computers";
import ensureBotInWorkspace from "../workspaces/ensure-bot-in-workspace";
import addTaskNote from "./add-task-note";
import grabTaskRow, { isOpenTask } from "./grab-task-scope";
import moveTask from "./move-task";
import updateTask from "./update-task";

type Params = {
    /**
     * The user the work runs for. The caller checked they (or the bot's
     * run) reach the task.
     */
    user_id: number | string;
    task_id: number | string;
    /**
     * The bot taking it over.
     */
    to_bot_id: number | string;
    /**
     * Where the work runs, for a task on a bot's own list: left out, the
     * new bot's own chat. A task on a workspace's list always runs there.
     */
    workspace_id?: number | string | null;
    /**
     * More for the brief; the task's own brief comes first.
     */
    instructions?: string;
    /**
     * Who hands it over, shown in the new bot's conversation and the
     * task's log.
     */
    handed_by: string;
    /**
     * The bot handing it over and the session it did from: the result is
     * reported back there (`relayJobToRequester`). None when a user does.
     */
    requested_by_bot_id?: number | string | null;
    requested_by_session_id?: number | string | null;
    /**
     * True only when the user asked for the work to begin now: the task
     * goes to doing and a job is queued. Left out (the default) it only
     * moves: the task goes to the new bot's list as to do and no job is
     * queued, since handing a task over is not asking for it to be worked.
     * Handing three tasks over "to wait for the go-ahead" once ran three
     * jobs that each only reported they were waiting.
     */
    start?: boolean;
};

export type HandedOverTask = {
    task: BUN_SQLITE_COBBLE_TASKS;
    /**
     * The job doing the work; null when it wasn't started.
     */
    job_id: number | string | null;
    /**
     * The session the run opened; null when it wasn't started.
     */
    session_id: number | null;
    bot_name: string;
    workspace_id: number | null;
    /**
     * Says the bot was added to the workspace first, or "".
     */
    joined: string;
};

/**
 * Hands an open task to another bot: a task in a workspace stays there and
 * becomes the new bot's there (the work runs in that workspace), one on a
 * bot's own list moves to the new bot's. Handing it over is not asking for
 * it to be worked, so by default it only moves: the task goes to the new
 * bot's list as to do, no job is queued and the notice says so. With
 * `start` true (the user asked for the work to begin now) the task goes to
 * doing, its log says who handed it over, and a job is queued with the
 * task's brief and `params.tracker_task_id`, so the bot moves this same task
 * along and the job's end is noted on it. That run gets a session of its own
 * (`startHandOverRun`), as a crew request's answer does: handed over by a
 * bot, its report goes back to that bot and the run can send it a word on
 * the way. A task that only moves leaves its notice in the conversation the
 * new bot is in, since nothing runs yet.
 */
export default async function handOverTask({
    user_id,
    task_id,
    to_bot_id,
    workspace_id,
    instructions,
    handed_by,
    requested_by_bot_id,
    requested_by_session_id,
    start = false,
}: Params): Promise<HandedOverTask> {
    const task = await grabTaskRow({ task_id });

    if (!isOpenTask({ status: task.status })) {
        throw new AppError(`Task #${task.id} is ${task.status}. Only an open task can be handed over.`);
    }

    if (requested_by_bot_id && Number(to_bot_id) == Number(requested_by_bot_id)) {
        throw new AppError(`Hand the task to another bot, not yourself.`);
    }

    const run_workspace_id = handOverPlace({
        workspace_id: task.workspace_id,
        asked_workspace_id: workspace_id,
        label: `Task #${task.id}`,
    });

    const bot = await grabBotById({ bot_id: to_bot_id });

    if (!bot?.id) {
        throw new AppError(`Bot not found.`);
    }

    const joined = run_workspace_id ? await ensureBotInWorkspace({ user_id, bot, workspace_id: run_workspace_id }) : "";

    /**
     * The user must reach the bot there: its own chat, or the workspace.
     */
    const conversation = await grabUserConversation({ user_id, bot_id: bot.id, workspace_id: run_workspace_id });
    const title = (task.title || "Task").slice(0, 80);
    const open = start ? await grabOpenHandOverRun({ user_id, bot_id: bot.id, tracker_task_id: task.id }) : null;

    if (open) {
        throw new AppError(
            `${bot.name} already has "${title}" ${open.status == "pending" ? "queued" : "under way"} (run #${open.id}).`,
        );
    }

    /**
     * A workspace's task stays in the workspace with the new bot as the one
     * who has it; a bot's own moves to the new bot's own list.
     */
    const moved = await moveTask({ task_id: task.id!, bot_id: bot.id, workspace_id: task.workspace_id || null });
    const computers = await grabBotComputers({ bot_id: bot.id, workspace_id: run_workspace_id });

    const brief = [
        task.description?.trim(),
        instructions?.trim(),
        `This is task #${task.id} on ${task.workspace_id ? "this workspace's" : "your"} list, handed over by ${handed_by}. Move it along with update_task as you work, file what it produces on it, and mark it done once you've verified the work.`,
    ]
        .filter(Boolean)
        .join("\n\n");

    const run = start
        ? await startHandOverRun({
              user_id,
              bot,
              workspace_id: run_workspace_id,
              title,
              brief,
              tracker_task_id: Number(task.id),
              computer_id: computers[0]?.id || null,
              requested_by_bot_id,
              requested_by_session_id,
              notice: `${handed_by} handed me task #${task.id}: **${title}**`,
              task_ids: [Number(task.id)],
          })
        : null;
    const job_id = run?.job_id ?? null;
    const status = start ? "doing" : "todo";

    await updateTask({
        user_id,
        task_id: task.id!,
        status,
        updated_by_bot_id: requested_by_bot_id || null,
    });

    await addTaskNote({
        task_id: task.id!,
        text: `${handed_by} handed this over to ${bot.name}${start ? "" : ", to start when the user says so"}.`,
        author: requested_by_bot_id ? "bot" : "user",
        bot_id: requested_by_bot_id || null,
    });

    if (!start) {
        const session = await ensureBotSession({ user_id, bot_id: bot.id, workspace_id: run_workspace_id });

        await pushBotNotice({
            bot_id: bot.id,
            message: await insertBotMessage({
                bot_id: bot.id,
                session_id: Number(session.id),
                workspace_id: run_workspace_id,
                text: `${handed_by} handed me task #${task.id}: **${title}**. It's on my list; I'll start when you say.`,
                task_ids: [Number(task.id)],
            }),
        });
    }

    return {
        task: { ...moved, status },
        job_id,
        session_id: run?.session_id ?? null,
        bot_name: conversation.bot.name || bot.name || "The bot",
        workspace_id: run_workspace_id,
        joined,
    };
}
