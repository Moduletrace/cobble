import BunSQLite from "@moduletrace/bun-sqlite";
import type {
    BUN_SQLITE_COBBLE_BOT_SESSIONS,
    BUN_SQLITE_COBBLE_BOTS,
    BUN_SQLITE_COBBLE_BOTS_QUEUE,
} from "@/db/types/db";
import insertBotMessage from "../bots/insert-bot-message";
import ensureBotSession from "../bot-sessions/ensure-bot-session";
import stripQuestionRefs from "@/src/utils/strip-question-refs";
import parseJobJson from "@/src/bots-queue/parse-job-json";
import { AskStages } from "@/src/dict/ask-dict";

type Params = {
    job: BUN_SQLITE_COBBLE_BOTS_QUEUE;
    /**
     * The worker's report, or why it failed (markdown).
     */
    text: string;
    failed?: boolean;
    /**
     * The tracker tasks the job worked on, linked under the report.
     */
    task_ids?: (number | null)[];
};

/**
 * Reports a handed-over job back to the bot that handed it over
 * (`requested_by_bot_id`, the coordinator): a message in the conversation
 * it was handed over from (that user's active session there, which may
 * have moved on since), with the worker's report, flagged needs-you when the job
 * failed. Returns the message for the live push, or null when nobody
 * handed the job over.
 */
export default async function relayJobToRequester({ job, text, failed, task_ids }: Params) {
    if (!job.requested_by_bot_id || !job.bot_id || job.requested_by_bot_id == job.bot_id) {
        return null;
    }

    /**
     * A hand-over's run is its request's answer: `onAskJobEnded` reports it
     * back (and wakes the bot that handed it over), so it isn't told twice.
     */
    if (parseJobJson({ text: job.params })?.stage == AskStages.answer) return null;

    const worker = (
        await BunSQLite.sql<BUN_SQLITE_COBBLE_BOTS>({
            sql: `SELECT name FROM bots WHERE id = ? LIMIT 1`,
            values: [job.bot_id],
        })
    ).payload?.[0];

    const requester = (
        await BunSQLite.sql<BUN_SQLITE_COBBLE_BOTS>({
            sql: `SELECT id FROM bots WHERE id = ? LIMIT 1`,
            values: [job.requested_by_bot_id],
        })
    ).payload?.[0];

    if (!requester?.id) return null;

    const requested_from = job.requested_by_session_id
        ? (
              await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_SESSIONS>({
                  sql: `SELECT user_id, workspace_id FROM bot_sessions WHERE id = ? AND bot_id = ? LIMIT 1`,
                  values: [job.requested_by_session_id, requester.id],
              })
          ).payload?.[0]
        : null;

    if (!requested_from?.user_id) return null;

    const workspace_id = requested_from.workspace_id || null;
    const session = await ensureBotSession({ user_id: requested_from.user_id, bot_id: requester.id, workspace_id });

    const name = worker?.name || "A crew member";
    const title = job.title || "the job";

    /**
     * The worker's questions stay in its own conversation: a card here
     * would be answered into this one, and the worker would never hear.
     */
    const report = stripQuestionRefs({ text });
    const where = report.removed
        ? `\n\n_They asked you something in their own conversation: [bot:${job.bot_id}]._`
        : "";

    const message = await insertBotMessage({
        bot_id: requester.id,
        session_id: Number(session.id),
        workspace_id,
        text:
            (failed
                ? `${name} couldn't finish **${title}**. ${report.text}`
                : `${name} finished **${title}**. Their report:\n\n${report.text}`
            ).trim() + where,
        needs_you: failed,
        task_ids,
    });

    return { bot_id: requester.id, message };
}
