import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOTS_QUEUE } from "@/db/types/db";
import insertBotMessage from "../bots/insert-bot-message";
import setBotFace from "../bots/set-bot-face";
import relayJobToRequester from "./relay-job-to-requester";
import noteTrackerTask from "./note-tracker-task";
import recordHookCallResponse from "../bot-hooks/record-hook-call-response";
import jobSessionId from "./job-session-id";
import grabJobUserId from "./grab-job-user-id";
import { BotNeedsYouStatusLine } from "@/src/dict/bot-queue-dict";
import grabSessionAskId from "../bot-sessions/grab-session-ask-id";
import onAskJobEnded from "../asks/on-ask-job-ended";
import isUnattendedHookSession from "../bot-hooks/is-unattended-hook-session";
import settleInstallRequest from "../install-requests/settle-install-request";
import settleCoordinatorRequests from "../coordinator-requests/settle-coordinator-requests";
import jobTrackerTaskId from "./job-tracker-task-id";
import pauseFailedPlanStep from "../bot-plans/pause-failed-plan-step";
import pushBotPlan from "@/src/bots-queue/push-bot-plan";
import attachJobCallsToMessage from "../usage/attach-job-calls-to-message";
import grabJobFiles from "./grab-job-files";
import failedJobFilesText from "./failed-job-files-text";
import attachJobTracesToMessage from "./attach-job-traces-to-message";

type Params = {
    job: BUN_SQLITE_COBBLE_BOTS_QUEUE;
    failure_message?: string;
};

/**
 * Wraps up a job that is out of attempts: stamps `finished_at` (so it's
 * reported once), closes its own `bot_tasks` row, tells the user in the
 * bot's conversation and sets the bot to needs-you for that user. A handed-over job's failure also goes to the bot that handed it over, and
 * blocks the handed-over task it worked on (`noteTrackerTask`). A hook run's
 * calls keep why it failed (`recordHookCallResponse`). A job working a crew request ends it
 * (`onAskJobEnded`) and leaves the bot's face alone.
 */
export default async function notifyBotJobFailed({
    job,
    failure_message,
}: Params) {
    if (!job.id || !job.bot_id) {
        throw new Error(`Job has no id or bot.`);
    }

    await BunSQLite.sql({
        sql: `UPDATE bots_queue SET finished_at = ? WHERE id = ?`,
        values: [Date.now(), job.id],
    });

    /**
     * The run's own row is over too: left active it is the task every read
     * of `grabActiveBotTask` returns for that user, so the conversation
     * keeps showing a run that ended (one failed task in October was still
     * the active task of its conversation months later), and no later run's
     * progress could show in its place.
     */
    if (job.task_id) {
        await BunSQLite.sql({
            sql: `UPDATE bot_tasks SET status = 'done', updated_at = ? WHERE id = ?`,
            values: [Date.now(), job.task_id],
        });
    }

    /**
     * A handed-over task's failed run links to that task.
     */
    const task_ids = [jobTrackerTaskId({ job })];

    /**
     * What the run saved before it failed goes with the notice: three
     * finished pictures once sat in the bot's files while the user only
     * read "I couldn't reply" (production, Dec 2026).
     */
    const files_text = failedJobFilesText({ files: await grabJobFiles({ job }).catch(() => []) });

    const message = await insertBotMessage({
        bot_id: job.bot_id,
        session_id: await jobSessionId({ job }),
        workspace_id: job.workspace_id || null,
        text: [
            failure_message ||
                [
                    job.kind == "reply"
                        ? `I couldn't reply.`
                        : `I couldn't finish "${job.title || "the job"}".`,
                    job.last_error,
                ]
                    .filter(Boolean)
                    .join(" "),
            files_text,
        ]
            .filter(Boolean)
            .join("\n\n"),
        needs_you: true,
        task_ids,
        failed_job_id: job.id,
    });

    /**
     * The notice's details show the run's model calls, the failed ones
     * with why, so "I couldn't reply" can be explained.
     */
    if (message?.id) {
        await attachJobCallsToMessage({ job_id: job.id, message_id: Number(message.id) });
        await attachJobTracesToMessage({ job_id: job.id, message_id: Number(message.id) });
    }

    const user_id = await grabJobUserId({ job });

    /**
     * A plan whose step this run was working is paused with it: nothing
     * would ever advance it, so its card would show that step in progress
     * forever and every later reply would be told the plan is running and
     * may not move it.
     */
    const paused_plan = await pauseFailedPlanStep({ job }).catch(() => null);

    if (paused_plan) await pushBotPlan(paused_plan);

    /**
     * A silent hook's run is followed by nobody, so it never shows on the
     * bot's face. A crew request's does, and so does a hook that isn't
     * silent: the bot answering it is working.
     */
    const unattended = await isUnattendedHookSession({ session_id: job.session_id });

    const bot = user_id && !unattended
        ? await setBotFace({
              bot_id: job.bot_id,
              user_id,
              face: "needs-you",
              status_line: BotNeedsYouStatusLine,
              workspace_id: job.workspace_id || null,
          })
        : null;

    await noteTrackerTask({ job, failure: failure_message || job.last_error || "" });

    await recordHookCallResponse({
        job,
        status: "failed",
        response: job.last_error || failure_message || "The run failed.",
        message_id: message?.id,
    });

    const relay = await relayJobToRequester({
        job,
        text: failure_message || job.last_error || "",
        failed: true,
        task_ids,
    });

    await onAskJobEnded({ job, text: failure_message || job.last_error || "", failed: true });

    await settleInstallRequest({ job, text: failure_message || job.last_error || "", failed: true });
    await settleCoordinatorRequests({ job, text: failure_message || job.last_error || "", failed: true });

    return { message, bot, relay };
}
