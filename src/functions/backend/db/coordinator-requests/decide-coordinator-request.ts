import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS } from "@/db/types/db";
import pushBotNotice from "@/src/bots-queue/push-bot-notice";
import AppError from "@/src/utils/app-error";
import coordinatorRequestBlock from "@/src/utils/coordinator-request-block";
import grabCrewRole from "../access/grab-crew-role";
import conversationLock, { conversationLockKey } from "../bot-sessions/conversation-lock";
import ensureBotSession from "../bot-sessions/ensure-bot-session";
import grabCoordinatorBot from "../bots/grab-coordinator-bot";
import insertUserMessage from "../bots/insert-user-message";
import enqueueBotReply from "../bots-queue/enqueue-bot-reply";
import deliverCoordinatorRequestOutcome from "./deliver-coordinator-request-outcome";
import grabCoordinatorRequest from "./grab-coordinator-request";
import grabCoordinatorRequestView from "./grab-coordinator-request-view";

type Params = {
    user_id: number | string;
    request_id: number | string;
    decision: "approve" | "reject";
};

/**
 * The super admin decided a worker's request from its card. Claims it once
 * (only while pending, an approval only before it expires). A rejection
 * goes straight back to the worker. An approval is posted in the super
 * admin's conversation with the coordinator as their own message, carrying
 * the request word for word (so what they approved is what the
 * coordinator's crew tools read as the user asking), and queues the
 * coordinator's reply to it, which does it and answers it. Returns the
 * request as its card now shows it.
 */
export default async function decideCoordinatorRequest({ user_id, request_id, decision }: Params) {
    if ((await grabCrewRole({ user_id })) != "super_admin") {
        throw new AppError(`Only the super admin decides what the coordinator does.`);
    }

    const request = await grabCoordinatorRequest({ request_id, user_id });
    const now = Date.now();
    const claimed = await BunSQLite.sql<BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS>({
        sql: `UPDATE coordinator_requests SET status = ?, decided_at = ?, decided_by = ?, updated_at = ?
            WHERE id = ? AND status = 'pending' ${decision == "approve" ? "AND expires_at > ?" : ""} RETURNING *`,
        values: [decision == "approve" ? "approved" : "rejected", now, Number(user_id), now, Number(request.id), ...(decision == "approve" ? [now] : [])],
    });

    if (!claimed.payload?.[0]) {
        if (request.status != "pending") throw new AppError(`This request was already ${request.status}.`);
        throw new AppError(`This request expired. The bot has to ask again.`);
    }

    if (decision == "reject") {
        await BunSQLite.sql({
            sql: `UPDATE coordinator_requests SET answer = ? WHERE id = ?`,
            values: [`Rejected by the super admin.`, Number(request.id)],
        });
        await deliverCoordinatorRequestOutcome({ request_id: Number(request.id) });

        return await grabCoordinatorRequestView({ request_id, user_id });
    }

    try {
        const coordinator = await grabCoordinatorBot();
        const owner_id = Number(coordinator?.user_id) || 0;

        const coordinator_id = Number(coordinator?.id) || 0;

        if (!coordinator_id || !owner_id) throw new AppError(`There's no coordinator to hand it to.`);

        const view = await grabCoordinatorRequestView({ request_id, user_id });
        const text = [
            `I approved this request from ${view.bot_name}. Do what it asks, and only that, then answer it with answer_coordinator_request.`,
            coordinatorRequestBlock({
                request_id: view.id,
                bot: `${view.bot_name} (bot ${view.bot_id})`,
                user: view.user_name,
                place: view.workspace_name ? `in the workspace ${view.workspace_name}` : "in its own chat",
                computer: view.computer_name,
                title: view.title,
                request: view.request,
                reason: view.reason,
            }),
        ].join("\n\n");

        await conversationLock.run({
            key: conversationLockKey({ user_id: owner_id, bot_id: coordinator_id, workspace_id: null }),
            task: async () => {
                const session = await ensureBotSession({ user_id: owner_id, bot_id: coordinator_id, workspace_id: null });
                const message = await insertUserMessage({ bot_id: coordinator_id, session_id: Number(session.id), workspace_id: null, text });

                await BunSQLite.sql({
                    sql: `UPDATE coordinator_requests SET coordinator_session_id = ?, message_id = ?, updated_at = ? WHERE id = ?`,
                    values: [Number(session.id), Number(message.id), Date.now(), Number(request.id)],
                });
                await pushBotNotice({ bot_id: coordinator_id, message }).catch(() => undefined);
                await enqueueBotReply({
                    user_id: owner_id,
                    bot_id: coordinator_id,
                    session_id: Number(session.id),
                    message_id: Number(message.id),
                    params: { coordinator_request_id: Number(request.id) },
                });
            },
        });
    } catch (error) {
        const reason = error instanceof AppError ? error.message : `It couldn't be handed to the coordinator.`;

        await BunSQLite.sql({
            sql: `UPDATE coordinator_requests SET status = 'failed', answer = ?, answered_at = ?, updated_at = ? WHERE id = ? AND status = 'approved'`,
            values: [reason, Date.now(), Date.now(), Number(request.id)],
        });
        await deliverCoordinatorRequestOutcome({ request_id: Number(request.id) });

        throw error;
    }

    return await grabCoordinatorRequestView({ request_id, user_id });
}
