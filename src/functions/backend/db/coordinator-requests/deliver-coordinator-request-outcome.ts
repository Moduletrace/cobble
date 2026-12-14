import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOT_SESSIONS, BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS } from "@/db/types/db";
import pushBotNotice from "@/src/bots-queue/push-bot-notice";
import type { CoordinatorRequestStatus } from "@/src/dict/coordinator-request-dict";
import { logError } from "@/src/functions/backend/logger";
import coordinatorRequestOutcomeMessage from "@/src/utils/coordinator-request-outcome-message";
import stripQuestionRefs from "@/src/utils/strip-question-refs";
import ensureBotSession from "../bot-sessions/ensure-bot-session";
import insertUserMessage from "../bots/insert-user-message";
import enqueueBotReply from "../bots-queue/enqueue-bot-reply";

type Params = {
    request_id: number | string;
};

/**
 * Tells the worker how its request to the coordinator ended (rejected,
 * done, refused or failed): a message in its conversation (the session it
 * asked from while that's active, else its active one there), on the
 * user's side and shown as from the coordinator, which wakes it to carry
 * on. Never throws.
 */
export default async function deliverCoordinatorRequestOutcome({ request_id }: Params) {
    try {
        const request = (
            await BunSQLite.sql<BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS>({
                sql: `SELECT * FROM coordinator_requests WHERE id = ? LIMIT 1`,
                values: [Number(request_id)],
            })
        ).payload?.[0];

        if (!request?.id || !request.user_id || !request.bot_id) return;

        const session = await pickWorkerSession({ request });
        const message = await insertUserMessage({
            bot_id: request.bot_id,
            session_id: Number(session.id),
            workspace_id: session.workspace_id || null,
            text: coordinatorRequestOutcomeMessage({
                request_id: request.id,
                status: (request.status || "failed") as CoordinatorRequestStatus,
                title: request.title || "",
                /**
                 * A question the coordinator asked stays in its own
                 * conversation: a card here would answer into this one.
                 */
                answer: request.answer ? stripQuestionRefs({ text: request.answer }).text : request.answer,
            }),
            from_coordinator_request_id: request.id,
        });

        await BunSQLite.sql({ sql: `UPDATE bot_sessions SET unread = 1 WHERE id = ?`, values: [session.id!] });
        await pushBotNotice({ bot_id: request.bot_id, message });

        await enqueueBotReply({
            user_id: request.user_id,
            bot_id: request.bot_id,
            session_id: Number(session.id),
            message_id: Number(message.id),
        });
    } catch (error) {
        await logError({
            title: `How a request to the coordinator ended didn't reach the bot that asked`,
            error,
            metadata: { request_id },
        }).catch(() => {});
    }
}

/**
 * The session the worker asked from while it's still where it talks,
 * else its conversation's active one there.
 */
async function pickWorkerSession({ request }: { request: BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS }) {
    const origin = request.session_id
        ? (
              await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_SESSIONS>({
                  sql: `SELECT * FROM bot_sessions WHERE id = ? AND bot_id = ? AND user_id = ? LIMIT 1`,
                  values: [request.session_id, request.bot_id!, request.user_id!],
              })
          ).payload?.[0]
        : null;

    if (origin?.id && origin.status == "active") return origin;

    return await ensureBotSession({
        user_id: request.user_id!,
        bot_id: request.bot_id!,
        workspace_id: request.workspace_id || null,
    });
}
