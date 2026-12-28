import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOT_MESSAGES, BUN_SQLITE_COBBLE_BOT_PROCESSES, BUN_SQLITE_COBBLE_BOT_SESSIONS } from "@/db/types/db";
import pushBotNotice from "@/src/bots-queue/push-bot-notice";
import { BotProcessData } from "@/src/data/bot-process-data";
import processReportMessage from "@/src/utils/bot-process/process-report-message";
import currentPlanStepIndex from "@/src/utils/current-plan-step-index";
import parseBotPlanSteps from "@/src/utils/parse-bot-plan-steps";
import grabBotPlan from "../bot-plans/grab-bot-plan";
import ensureBotSession from "../bot-sessions/ensure-bot-session";
import insertUserMessage from "../bots/insert-user-message";
import enqueueBotReply from "../bots-queue/enqueue-bot-reply";

/**
 * Tells a bot how its background process ended: a message on the user's side
 * of the conversation it was started from, shown as the app's report, which
 * wakes the bot to carry on. Its plan step or crew request goes on with that
 * reply. Marked reported last, and a message already there is used again, so
 * one cut off half way is finished by the next try. Throws when it couldn't.
 */
export default async function reportBotProcess({ process }: { process: BUN_SQLITE_COBBLE_BOT_PROCESSES }) {
    const user_id = Number(process.user_id);
    const bot_id = Number(process.bot_id);
    const earlier = (
        await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_MESSAGES>({
            sql: `SELECT id, session_id FROM bot_messages WHERE bot_id = ? AND from_process_id = ? LIMIT 1`,
            values: [bot_id, Number(process.id)],
        })
    ).payload?.[0];

    let message_id = Number(earlier?.id) || 0;
    let session_id = Number(earlier?.session_id) || 0;

    if (!message_id) {
        const session = await pickSession({ process });

        session_id = Number(session.id);

        const message = await insertUserMessage({
            bot_id,
            session_id,
            workspace_id: Number(session.workspace_id) || null,
            text: processReportMessage({ process, output_chars: BotProcessData.ReportOutputChars }),
            from_process_id: Number(process.id),
        });

        message_id = Number(message.id);

        await BunSQLite.sql({ sql: `UPDATE bot_sessions SET unread = 1 WHERE id = ?`, values: [session_id] });
        /**
         * Live only: the bot's answer to it is what notifies.
         */
        await pushBotNotice({ bot_id, message, quiet_push: true });
    }

    const ask_id = Number(process.ask_id) || 0;
    const plan_id = (await isPlanWaiting({ process })) ? Number(process.plan_id) : 0;

    await enqueueBotReply({
        user_id,
        bot_id,
        session_id,
        message_id,
        params: {
            process_id: Number(process.id),
            ...(ask_id ? { ask_id } : {}),
            ...(plan_id ? { plan_id } : {}),
        },
    });

    await BunSQLite.sql({
        sql: `UPDATE bot_processes SET reported_at = ?, updated_at = ? WHERE id = ?`,
        values: [Date.now(), Date.now(), Number(process.id)],
    });
}

/**
 * The session it was started from, else (deleted since) the conversation's
 * active one there.
 */
async function pickSession({ process }: { process: BUN_SQLITE_COBBLE_BOT_PROCESSES }) {
    const own = (
        await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_SESSIONS>({
            sql: `SELECT * FROM bot_sessions WHERE id = ? AND bot_id = ? AND user_id = ? LIMIT 1`,
            values: [Number(process.session_id), Number(process.bot_id), Number(process.user_id)],
        })
    ).payload?.[0];

    return (
        own ??
        (await ensureBotSession({
            user_id: Number(process.user_id),
            bot_id: Number(process.bot_id),
            workspace_id: Number(process.workspace_id) || null,
        }))
    );
}

/**
 * A plan the user paused or that ended meanwhile gets no step run: the
 * report is answered as an ordinary message.
 */
async function isPlanWaiting({ process }: { process: BUN_SQLITE_COBBLE_BOT_PROCESSES }) {
    if (!Number(process.plan_id)) return false;

    const plan = await grabBotPlan({ plan_id: Number(process.plan_id) }).catch(() => null);

    return plan?.status == "active" && currentPlanStepIndex({ steps: parseBotPlanSteps({ text: plan.steps }) }) != null;
}
