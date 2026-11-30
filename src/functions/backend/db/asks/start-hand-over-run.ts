import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOT_ASKS, BUN_SQLITE_COBBLE_BOTS, BunSQLiteTables } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import { AskStages } from "@/src/dict/ask-dict";
import pushBotNotice from "@/src/bots-queue/push-bot-notice";
import AppError from "@/src/utils/app-error";
import askPreviousSessionId from "@/src/utils/ask-previous-session-id";
import { truncateText } from "@/src/utils/truncate-text";
import grabActiveBotSession from "../bot-sessions/grab-active-bot-session";
import startBotSession from "../bot-sessions/start-bot-session";
import enqueueBotJob from "../bots-queue/enqueue-bot-job";
import grabOpenHandOverRun from "../bots-queue/grab-open-hand-over-run";
import insertBotMessage from "../bots/insert-bot-message";
import insertUserMessage from "../bots/insert-user-message";
import grabWorkspaceName from "../workspaces/grab-workspace-name";
import askRequestMessage from "./ask-request-message";
import grabOpenAskBySession from "./grab-open-ask-by-session";

type Params = {
    /**
     * The user the work runs for.
     */
    user_id: number | string;
    /**
     * The bot taking the work, and where it runs (null: its own chat).
     */
    bot: BUN_SQLITE_COBBLE_BOTS;
    workspace_id: number | null;
    title: string;
    brief: string;
    /**
     * The tracker task this run works, when a task is handed over.
     */
    tracker_task_id?: number | null;
    computer_id?: number | null;
    /**
     * The bot handing it over and the session it did from. None when a user
     * hands a task over from the UI.
     */
    requested_by_bot_id?: number | string | null;
    requested_by_session_id?: number | string | null;
    /**
     * Who hands it over, for the line that opens the session when no
     * hand-over record is made.
     */
    notice: string;
    task_ids?: number[];
};

export type HandOverRun = {
    job_id: number;
    session_id: number;
    /**
     * The hand-over's record (`bot_asks`, kind `hand_over`), when a bot
     * handed the work over.
     */
    ask_id: number | null;
};

/**
 * Starts work handed to a bot the way `ask_bot`'s answer starts: in a
 * session of its own (`startBotSession`), titled from the work, so it never
 * lands in whatever the bot's conversation was on. When a bot handed it
 * over, the session is a hand-over's (`bot_asks` with kind `hand_over`, no
 * gate: the user asked for it in their own words), so its thread leads back
 * to the session before it, the run (and any reply there while it is open)
 * can send that bot a word with `update_requester`, its report goes back and
 * wakes that bot (`onAskJobEnded`), and a late answer goes with
 * `answer_requester`. Handed over from inside a crew request's answer, the
 * run carries that request instead, so its result still reaches the bot
 * that asked.
 */
export default async function startHandOverRun({
    user_id,
    bot,
    workspace_id,
    title,
    brief,
    tracker_task_id,
    computer_id,
    requested_by_bot_id,
    requested_by_session_id,
    notice,
    task_ids,
}: Params): Promise<HandOverRun> {
    const bot_id = Number(bot.id);

    const open = await grabOpenHandOverRun({
        user_id,
        bot_id,
        tracker_task_id,
        title,
        requested_by_session_id,
    });

    if (open) {
        throw new AppError(
            `${bot.name} already has "${open.title || title}" ${open.status == "pending" ? "queued" : "under way"} (run #${open.id}). Don't hand it over again; its result comes back when it ends.`,
        );
    }

    const parent = requested_by_session_id
        ? await grabOpenAskBySession({ session_id: requested_by_session_id, user_id }).catch(() => null)
        : null;

    const previous = await grabActiveBotSession({ user_id, bot_id, workspace_id });
    const session = await startBotSession({ user_id, bot_id, workspace_id });
    const session_id = Number(session.id);

    /**
     * Titled from the work, so the sessions list says what it is before the
     * bot writes anything (`nameBotSession` renames it later).
     */
    await BunSQLite.sql({
        sql: "UPDATE bot_sessions SET title = ? WHERE id = ? AND title IS NULL",
        values: [title.slice(0, 120), session_id],
    }).catch(() => null);

    const requested = {
        requested_by_bot_id: requested_by_bot_id || undefined,
        requested_by_session_id: requested_by_session_id || undefined,
    };
    const tracker = tracker_task_id ? { tracker_task_id: Number(tracker_task_id) } : {};

    if (!requested_by_bot_id || parent?.id) {
        const job_id = Number(
            await enqueueBotJob({
                user_id,
                bot_id,
                session_id,
                title,
                instructions: brief,
                params: { ...tracker, ...(parent?.id ? { ask_id: Number(parent.id) } : {}) },
                computer_id: computer_id || undefined,
                ...requested,
            }),
        );

        await pushBotNotice({
            bot_id,
            message: await insertBotMessage({ bot_id, session_id, workspace_id, text: notice, task_ids }),
        });

        return { job_id, session_id, ask_id: null };
    }

    const ask_row: BUN_SQLITE_COBBLE_BOT_ASKS = {
        user_id: Number(user_id),
        workspace_id: workspace_id || undefined,
        requester_bot_id: Number(requested_by_bot_id),
        target_bot_id: bot_id,
        origin_session_id: Number(requested_by_session_id) || undefined,
        title: truncateText({ text: title.trim(), max: 120 }),
        request: truncateText({ text: brief.trim(), max: AppData.AskBriefMaxChars }),
        status: "working",
        kind: "hand_over",
        session_id,
        previous_session_id: askPreviousSessionId({ previous_session_id: previous?.id, session_id }) || undefined,
    };

    const inserted = await BunSQLite.insert<BUN_SQLITE_COBBLE_BOT_ASKS, (typeof BunSQLiteTables)[number]>({
        table: "bot_asks",
        data: [ask_row],
    });

    const ask_id = Number(inserted.postInsertReturn?.insertId) || 0;

    if (!inserted.success || !ask_id) {
        throw new Error(`Couldn't record the hand-over: ${inserted.msg}`);
    }

    const ask = { ...ask_row, id: ask_id };

    const message = await insertUserMessage({
        bot_id,
        session_id,
        workspace_id,
        text: askRequestMessage({ ask, requester_name: "", place: await grabWorkspaceName({ workspace_id }) }),
        from_ask_id: ask_id,
    });

    await pushBotNotice({ bot_id, message });

    let job_id: number;

    try {
        job_id = Number(
            await enqueueBotJob({
                user_id,
                bot_id,
                session_id,
                title,
                instructions: brief,
                params: { ...tracker, ask_id, stage: AskStages.answer },
                computer_id: computer_id || undefined,
                ...requested,
            }),
        );
    } catch (error) {
        /**
         * Nothing will work it: the tool call fails and says why, so the
         * record ends without waking anyone.
         */
        await BunSQLite.sql({
            sql: `UPDATE bot_asks SET status = 'failed', outcome = ?, updated_at = ? WHERE id = ?`,
            values: ["It couldn't be started.", Date.now(), ask_id],
        }).catch(() => null);

        throw error;
    }

    await BunSQLite.sql({
        sql: `UPDATE bot_asks SET job_id = ?, updated_at = ? WHERE id = ?`,
        values: [job_id, Date.now(), ask_id],
    });

    return { job_id, session_id, ask_id };
}
