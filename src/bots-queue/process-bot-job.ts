import type { BUN_SQLITE_COBBLE_BOTS_QUEUE } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import setBotFace from "@/src/functions/backend/db/bots/set-bot-face";
import completeBotJob from "@/src/functions/backend/db/bots-queue/complete-bot-job";
import failBotJob from "@/src/functions/backend/db/bots-queue/fail-bot-job";
import updateBotJob from "@/src/functions/backend/db/bots-queue/update-bot-job";
import insertBotJobUpdate from "@/src/functions/backend/db/bots-queue/insert-bot-job-update";
import insertBotJobTrace from "@/src/functions/backend/db/bots-queue/insert-bot-job-trace";
import grabReachableEnvs from "@/src/functions/backend/db/envs/grab-reachable-envs";
import { logError } from "@/src/functions/backend/logger";
import createKeyLock from "@/src/utils/create-key-lock";
import withTimeout from "@/src/utils/with-timeout";
import HarnessError from "@/src/harness/harness-error";
import deferBotJob from "@/src/functions/backend/db/bots-queue/defer-bot-job";
import recordBotHookFailure from "@/src/functions/backend/db/bot-hooks/record-bot-hook-failure";
import isUnattendedHookSession from "@/src/functions/backend/db/bot-hooks/is-unattended-hook-session";
import recordCronJobFailure from "@/src/functions/backend/db/cron-jobs/record-cron-job-failure";
import settleOneOffCronJob from "@/src/functions/backend/db/cron-jobs/settle-one-off-cron-job";
import scheduledRunRetryAt from "@/src/utils/scheduled-run-retry-at";
import providerRetryAt from "@/src/utils/provider-retry-at";
import grabModelRestMs from "@/src/harness/resolve/grab-model-rest-ms";
import {
    BotComputerBusyStatusLine,
    BotReplyJobTitle,
    BotWaitingStatusLine,
} from "@/src/dict/bot-queue-dict";
import BotJobFatalError from "./bot-job-fatal-error";
import BotJobClosingError from "./bot-job-closing-error";
import recordClosingRetry from "@/src/functions/backend/db/bots-queue/record-closing-retry";
import describeJobStep from "./describe-job-step";
import pushToSessionUser from "./push-to-session-user";
import taskStatusLine from "@/src/utils/task-status-line";
import grabWorkspaceName from "@/src/functions/backend/db/workspaces/grab-workspace-name";
import pushBotNotice from "./push-bot-notice";
import grabJobUserId from "@/src/functions/backend/db/bots-queue/grab-job-user-id";
import runBotJob from "./run-bot-job";
import parseJobJson from "./parse-job-json";
import nameBotSession from "./name-bot-session";
import pushBotSession from "./push-bot-session";
import grabSessionAskId from "@/src/functions/backend/db/bot-sessions/grab-session-ask-id";
import { registerJobAbort, unregisterJobAbort } from "./job-abort-registry";
import type { BotTraceData } from "@/src/types";
import type { BotJobUpdateData } from "@/src/types";
import type { BotJobContext, BotJobRunner } from "./types";
import type { BotJobUpdateKind } from "@/src/dict/bot-queue-dict";

/**
 * One job per computer at a time, across all running jobs.
 */
const computer_lock = createKeyLock();

/**
 * One reply per conversation at a time, so replies never cross in the
 * chat. A bot's other sessions answer side by side.
 */
const reply_lock = createKeyLock();

/**
 * Renew the lock well inside the timeout, so one slow write can't lose it.
 */
const HEARTBEAT_MS = Math.floor(AppData.BotQueueLockTimeoutMs / 4);

type Params = {
    job: BUN_SQLITE_COBBLE_BOTS_QUEUE;
    worker: string;
    /**
     * Defaults to `runBotJob`.
     */
    runner?: BotJobRunner;
};

/**
 * Runs one claimed job to the end: keeps its lock alive, waits for its
 * computer, runs it, then completes or fails it and pushes the outcome to
 * the user. If the job is cancelled or lost mid-way, its result is
 * dropped. A failed scheduled run (a routine) is retried with longer gaps
 * (`scheduledRunRetryAt`); once out of tries the user is told, and the
 * schedule keeps why (`recordCronJobFailure`); a one-off routine's run
 * deletes it when it succeeds and turns it off for a new time when it
 * doesn't (`settleOneOffCronJob`). A hook call's run is
 * retried the same way and its hook keeps why (`recordBotHookFailure`).
 */
export default async function processBotJob({
    job,
    worker,
    runner = runBotJob,
}: Params) {
    if (!job.id || !job.bot_id) return;

    const job_id = job.id;
    const bot_id = job.bot_id;
    const params = parseJobJson({ text: job.params }) || {};
    const schedule_id = Number(params.schedule_id) || null;
    const one_off = Boolean(schedule_id && params.once);
    const hook_id = Number(params.hook_id) || null;

    const controller = new AbortController();
    /**
     * The user's Stop, which is not a cancellation: the run stops at its
     * step and writes what it did so far, and that message is posted instead
     * of the app's plain stopped line (`stop-bot-jobs` waits
     * `AppData.BotStopSummaryMs` for it).
     */
    const stop_controller = new AbortController();
    let stop_requested = false;
    /**
     * Registered before the first read below: those queries can wait on a
     * busy database, and a Stop that arrived while they ran found nothing
     * to abort, so a stopped job went on running until its own next write.
     */
    registerJobAbort({
        job_id,
        abort: () => controller.abort(),
        stop_summary: () => {
            stop_requested = true;
            stop_controller.abort();
        },
    });

    /**
     * Its face changes only for the user it works for.
     */
    const user_id = await grabJobUserId({ job }).catch(() => null);

    /**
     * A crew request's session is hidden and is never named. A silent
     * hook's thread is followed by nobody either: its runs change no face
     * (a hook that isn't silent takes the conversation over, so its runs
     * show like any other); a request's does, so the bot it was passed to
     * shows its work.
     */
    const in_ask = Boolean(
        await grabSessionAskId({ session_id: Number(job.session_id) }).catch(() => null),
    );
    const unattended = await isUnattendedHookSession({ session_id: job.session_id }).catch(() => false);

    if (controller.signal.aborted) {
        unregisterJobAbort({ job_id });
        return;
    }
    /**
     * The deadline is the one abort that is a failure, not a cancellation:
     * the job's error is then the timeout's, not the "Cancelled." an
     * aborted model request reports.
     */
    const timeout_message = `"${job.title || "The job"}" took too long and was stopped.`;
    let timed_out = false;
    /**
     * Set once the run reports a step (a tool call): its attempt is spent.
     */
    let worked = false;

    /**
     * A stopped job never touches the face again: `stopBotJobs` already set
     * it to idle, and a late `working` or `asleep` would push over that and
     * leave a bot that shows work with nothing behind it.
     */
    const setFace = async (face: Omit<Parameters<typeof setBotFace>[0], "bot_id" | "user_id" | "workspace_id">) => {
        if (!user_id || unattended || controller.signal.aborted) return;

        await pushBotNotice({
            bot_id,
            bot: await setBotFace({ bot_id, user_id, workspace_id: job.workspace_id || null, ...face }),
        });
    };

    /**
     * Stopping the bot from the chat aborts the request this job is
     * waiting on, here and now, rather than at the next heartbeat. The job
     * is already failed in the queue, so an abort is a cancellation and its
     * result is dropped (`controller.signal.aborted` below).
     */
    const update: BotJobContext["update"] = async (params) => {
        if (controller.signal.aborted) return false;

        const held = await updateBotJob({ job_id, worker, ...params });

        if (!held) controller.abort();

        return held;
    };

    /**
     * Saves one line of what the run is doing and pushes it live: the
     * thinking row reads it under its label, a reload reads it back from
     * the job's progress. A report (the step a finished turn took) and a
     * progress note (something long still in flight) are the same write,
     * fed differently.
     */
    const savedStep = async ({ kind, text, metadata }: { kind: BotJobUpdateKind; text: string; metadata: Record<string, unknown> }) => {
        if (controller.signal.aborted) return;

        try {
            if (!(await update({ progress: text }))) return;

            /**
             * The run has done real work: a later wait for the models to
             * come back must not give its attempt back, or a run that
             * wrote files and then met a resting model replays from turn 1
             * as many times as the outage lasts.
             */
            worked = true;

            const row = await insertBotJobUpdate({ job_id, bot_id, kind, text, metadata });

            await pushToSessionUser({
                session_id: job.session_id,
                data: {
                    event: "server:bot-job-update",
                    data: {
                        ...row,
                        task_id: job.task_id || null,
                        session_id: job.session_id || null,
                    } satisfies BotJobUpdateData,
                },
            });
        } catch (error) {
            await logError({ title: `Bot job #${job_id} step not saved`, error }).catch(() => {});
        }
    };

    const report: BotJobContext["report"] = async (step) => {
        const described = describeJobStep(step);

        if (!described) return;

        await savedStep(described);
    };

    const progress: BotJobContext["progress"] = async (text) => {
        await savedStep({ kind: "progress", text, metadata: {} });
    };

    /**
     * Every secret the run reaches, blanked out of the trace it keeps: a
     * tool's arguments and answer carry whatever it handled, and the trace
     * is read by the user long after the run.
     */
    let trace_secrets: { key: string; value: string }[] | undefined;
    /**
     * Rows this process wrote for the job, against
     * `AppData.BotTraceRowsPerJob`: a run that goes on for hours mustn't
     * fill the database with its details.
     */
    let traced_rows = 0;

    const trace: BotJobContext["trace"] = async (entry) => {
        if (!job.session_id || traced_rows >= AppData.BotTraceRowsPerJob) return;

        try {
            trace_secrets ??= user_id
                ? await grabReachableEnvs({
                      bot_id,
                      user_id,
                      workspace_id: job.workspace_id,
                      computer_id: job.computer_id,
                  }).then((envs) =>
                      [...envs.on_computer, ...envs.tools_only].map(({ key, value }) => ({ key, value })),
                  )
                : [];

            const row = await insertBotJobTrace({
                job_id,
                bot_id,
                session_id: Number(job.session_id) || null,
                trace: entry,
                secrets: trace_secrets,
            });

            traced_rows++;

            /**
             * The entry itself stays out of the push: the open drawer
             * reads it from the API, so a long tool result never crosses
             * a socket to a phone that isn't looking.
             */
            await pushToSessionUser({
                session_id: job.session_id,
                data: {
                    event: "server:bot-trace",
                    data: { job_id, session_id: row.session_id ? Number(row.session_id) : null } satisfies BotTraceData,
                },
            });
        } catch (error) {
            await logError({ title: `Bot job #${job_id} trace not saved`, error }).catch(() => {});
        }
    };

    const heartbeat = setInterval(() => {
        update({}).catch(() => {});
    }, HEARTBEAT_MS);
    try {
        /**
         * The face changes once the job really starts, after any wait for
         * its computer.
         */
        const run = async () => {
            await setFace({
                face: "working",
                status_line:
                    job.kind == "reply"
                        ? BotReplyJobTitle
                        : taskStatusLine({ workspace_name: await grabWorkspaceName({ workspace_id: job.workspace_id }) }),
            });

            /**
             * A deadline per attempt for a reply: the heartbeat keeps the
             * lock alive for as long as this run takes, so without one a
             * chat answer that never comes would hold the conversation's
             * slot forever. A task run has none: a command or a build may
             * legitimately hold its computer for hours (`computer_bash` has
             * no time limit either), and Stop still ends it here and now.
             */
            return await withTimeout({
                timeout_ms: job.kind == "task" ? null : AppData.BotJobAttemptTimeoutMs,
                signal: controller.signal,
                message: timeout_message,
                on_timeout: () => {
                    timed_out = true;
                },
                task: (run_signal) =>
                    runner({
                        job,
                        params,
                        checkpoint: parseJobJson({ text: job.checkpoint }),
                        signal: run_signal,
                        stop_signal: stop_controller.signal,
                        update,
                        report,
                        progress,
                        trace,
                    }),
            });
        };

        /**
         * A task whose computer is busy says so while it waits, so the
         * user doesn't see silence.
         */
        const runOnComputer = async (computer_id: number) => {
            if (computer_lock.busy({ key: computer_id })) {
                await setFace({ face: "asleep", status_line: BotComputerBusyStatusLine });
            }

            return await computer_lock.run({ key: computer_id, task: () => run() });
        };

        const outcome =
            job.kind == "reply"
                ? await reply_lock.run({ key: job.session_id || `bot-${bot_id}`, task: () => run() })
                : job.computer_id
                  ? await runOnComputer(job.computer_id)
                  : await run();

        if (controller.signal.aborted) return;

        const completion = await completeBotJob({
            job_id,
            worker,
            result: outcome.result,
            needs_you: outcome.needs_you,
            silent: outcome.silent,
            attachments: outcome.attachments,
            tool_log: outcome.tool_log,
            task_ids: outcome.task_ids,
            plan_id: outcome.plan_message_id,
            exhausted: outcome.exhausted,
            stopped: stop_requested,
        });

        await pushBotNotice({ bot_id, ...completion });

        if (one_off && schedule_id) {
            await settleOneOffCronJob({
                cron_job_id: schedule_id,
                job_id,
                failure: stop_requested
                    ? `Its run was stopped.`
                    : outcome.exhausted
                      ? `Its run used every step it had without finishing.`
                      : undefined,
            }).catch(async (error: unknown) => {
                await logError({ title: `One-off schedule #${schedule_id} not settled`, error }).catch(() => {});
            });
        }

        /**
         * Once the first exchange is sent, the bot names the session and
         * previews it. After the reply is pushed, so it never waits on it;
         * a model that can't answer now leaves the session for the next
         * job to name. Tasks name too: a session the coordinator's
         * delegation or a routine opened has no reply to name it.
         */
        if (!in_ask && completion.message?.session_id) {
            /**
             * The message's session, not the job's as it was claimed: a
             * reply that moved the conversation on answered in the new one.
             */
            const session_id = Number(completion.message.session_id);

            /**
             * No job signal: the job is already complete, so its heartbeat
             * no longer holds a lock and would abort this naming turn.
             */
            const named = await nameBotSession({
                session_id,
                bot_id,
                workspace_id: job.workspace_id,
            }).catch(async (error: unknown) => {
                await logError({ title: `Bot session #${session_id} not named`, error }).catch(
                    () => {},
                );
                return false;
            });

            if (named) {
                await pushBotSession({
                    session_id,
                    bot_id,
                    workspace_id: job.workspace_id,
                });
            }
        }
    } catch (error: unknown) {
        if (controller.signal.aborted) return;

        /**
         * A stopped run that couldn't write its summary leaves the job open:
         * `stop-bot-jobs` fails it and posts the plain stopped line when its
         * wait runs out, so a stop is never turned into a retryable failure.
         */
        if (stop_requested) return;

        /**
         * Every model is cooling down (rate limits): nothing was tried, so
         * wait for the first to come back without using an attempt.
         */
        if (error instanceof HarnessError && error.resting) {
            const deferred = await deferBotJob({
                job_id,
                worker,
                until: error.retry_at || Date.now() + AppData.HarnessCooldownMs,
                refund: !worked,
            });

            if (deferred) await setFace({ face: "asleep", status_line: BotWaitingStatusLine });

            return;
        }

        const message = timed_out
            ? timeout_message
            : error instanceof Error
              ? error.message
              : String(error);
        const tries = Number(job.attempts) || 1;

        const failed = await failBotJob({
            job_id,
            worker,
            error: message,
            fatal: error instanceof BotJobFatalError,
            failure_message: schedule_id
                ? `My scheduled run "${job.title || "Scheduled task"}" failed after ${tries} ${tries == 1 ? "try" : "tries"}: ${message}`
                : hook_id
                  ? `My run for the hook "${job.title || "Hook call"}" failed after ${tries} ${tries == 1 ? "try" : "tries"}: ${message}`
                  : undefined,
        }).catch(async (fail_error) => {
            await logError({
                title: `Bot job #${job_id} couldn't be failed`,
                error: fail_error,
            }).catch(() => {});
            return null;
        });

        /**
         * Every failed try is on the Activity page, so a model or provider
         * that keeps failing shows there and not only in one chat.
         */
        if (failed) {
            const final = failed.status == "failed";

            await logError({
                title: final
                    ? `Bot job #${job_id} failed`
                    : `Bot job #${job_id} failed, retrying (try ${tries})`,
                error: timed_out ? new Error(timeout_message) : error,
                user_id: user_id || undefined,
                details: [
                    { label: "Bot", value: bot_id },
                    { label: "Kind", value: job.kind },
                    { label: "Title", value: job.title || "" },
                    { label: "Try", value: tries },
                ],
                metadata: {
                    job_id,
                    bot_id,
                    kind: job.kind,
                    session_id: job.session_id,
                    workspace_id: job.workspace_id,
                    schedule_id,
                    hook_id,
                    fatal: error instanceof BotJobFatalError,
                    harness_code: error instanceof HarnessError ? error.code : undefined,
                },
            }).catch(() => {});
        }

        if (failed?.notice) {
            await pushBotNotice({ bot_id, ...failed.notice });
        }

        if (schedule_id && failed?.status == "failed") {
            await (
                one_off
                    ? settleOneOffCronJob({ cron_job_id: schedule_id, job_id, failure: `Its run failed: ${message}` })
                    : recordCronJobFailure({ cron_job_id: schedule_id, job_id, error: message })
            ).catch(() => {});
        }

        if (hook_id && failed?.status == "failed") {
            await recordBotHookFailure({ hook_id, job_id, error: message }).catch(() => {});
        }

        /**
         * A routine's or hook call's retry waits long enough for an outage
         * to pass.
         */
        if ((schedule_id || hook_id) && failed?.status == "pending") {
            await deferBotJob({ job_id, worker, until: scheduledRunRetryAt({ attempts: failed.attempts }) });
        }

        /**
         * A retry no sooner than the provider said to come back, but no
         * later than the model rest: its models are benched no longer
         * than that, and a quota reset days away would otherwise hold the
         * job for `AppData.HarnessMaxCooldownMs`.
         */
        if (
            failed?.status == "pending" &&
            error instanceof HarnessError &&
            error.retryable &&
            error.retry_at
        ) {
            await deferBotJob({
                job_id,
                worker,
                until: providerRetryAt({ retry_at: error.retry_at, rest_ms: await grabModelRestMs() }),
            });
        }

        /**
         * A reply that fumbled closing its answer goes again in a moment,
         * told why. The bot stays on working: it is still answering, and
         * the waiting line means models resting.
         */
        const closing_retry = failed?.status == "pending" && error instanceof BotJobClosingError;

        if (closing_retry) {
            await recordClosingRetry({ job_id, note: error.note, reason: message, attempt: tries }).catch(async (record_error) => {
                await logError({ title: `Bot job #${job_id} retry not recorded`, error: record_error }).catch(() => {});
            });
        }

        /**
         * Waiting for its retry, the bot isn't working: a face left on
         * `working` read as a run stuck mid-step until the retry came.
         */
        if (failed?.status == "pending" && !closing_retry) {
            await setFace({ face: "asleep", status_line: BotWaitingStatusLine }).catch(() => {});
        }
    } finally {
        clearInterval(heartbeat);
        unregisterJobAbort({ job_id });
    }
}
