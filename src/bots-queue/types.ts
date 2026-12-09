import type { BUN_SQLITE_COBBLE_BOTS_QUEUE } from "@/db/types/db";
import type { TextLoopStep } from "@/src/harness/text/run-text-loop";
import type { HarnessTracer } from "@/src/harness/trace/types";
import type { HarnessToolUse } from "@/src/harness/types";

export type BotJobContext = {
    job: BUN_SQLITE_COBBLE_BOTS_QUEUE;
    params: Record<string, unknown>;
    /**
     * Saved by an earlier attempt, if the job was picked up again.
     */
    checkpoint: Record<string, unknown> | null;
    /**

    /**
     * Aborted when the job is cancelled or lost to another handler. Stop
     * work and return; the result is discarded.
     */
    signal: AbortSignal;
    /**
     * Aborted when the user stops this run from the chat. Unlike `signal`
     * the job is not cancelled: the run stops at the step it is on and
     * writes what it did so far (`StoppedRunNote`), which is posted as the
     * run's message. `stop-bot-jobs` gives it
     * `AppData.BotStopSummaryMs` before the plain stopped line goes out.
     */
    stop_signal: AbortSignal;
    /**
     * Save progress and a checkpoint. The lock is renewed on a timer
     * already, so call this for meaningful steps. False once the job is
     * cancelled or lost.
     */
    update: (params: {
        progress?: string;
        checkpoint?: Record<string, unknown>;
    }) => Promise<boolean>;
    /**
     * Records a model turn as a step (`bots_queue_updates`), saves it as
     * the job's progress and pushes it live. Pass it as the text loop's
     * `onStep`. Best effort: a failed write never stops the job.
     */
    report: (step: TextLoopStep) => Promise<void>;
    /**
     * Records a line the run itself reports while a long wait runs (media
     * being read, a video being sent to a model): a `progress` step in
     * `bots_queue_updates`, saved as the job's progress and pushed live,
     * so the thinking row says what is happening instead of nothing.
     * Best effort, like `report`.
     */
    progress: (text: string) => Promise<void>;
    /**
     * Keeps what the run did in detail (`bot_job_traces`): every turn with
     * its reasoning, every tool call with its arguments and answer, and
     * what the loop itself did. The conversation's debug view reads it.
     * Pass it as the text loop's `trace`. Best effort, redacted before it
     * is stored, and a failed write never stops the job.
     */
    trace: HarnessTracer;
};

export type BotJobOutcome = {
    /**
     * The completion message for the user (markdown).
     */
    result: string;
    needs_you?: boolean;
    /**
     * Finish without posting `result` (a reply with nothing left to answer).
     */
    silent?: boolean;
    /**
     * Files the bot wrote and asked to send with its message (`media`
     * ids), attached to the result message.
     */
    attachments?: number[];
    /**
     * Every tool call the run made (`runTextLoop`'s `tool_uses`), kept on
     * the result message as `tool_log`.
     */
    tool_log?: HarnessToolUse[];
    /**
     * The tracker tasks the run worked on (`onTask` from its task tools),
     * kept on the result message as `task_ids`.
     */
    task_ids?: number[];
    /**
     * The run used every step it was allowed and stopped before it finished
     * (its wrap up was announced). A handed-over task stays open only when
     * the run did no work, so the task is blocked rather than left `doing`
     * (`noteTrackerTask`).
     */
    exhausted?: boolean;
    /**
     * The plan the reply's message belongs to: the step it worked, or the
     * one it wrote. Kept on the message as a chip (`bot_messages.plan_id`).
     * A plan never queues its own next step: that starts from the card under
     * the step's report, answered by the user.
     */
    plan_message_id?: number;
};

export type BotJobRunner = (context: BotJobContext) => Promise<BotJobOutcome>;
