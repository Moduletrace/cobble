import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOTS, BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS, BunSQLiteTables } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import AppError from "@/src/utils/app-error";
import grabCrewRole from "../access/grab-crew-role";
import grabCoordinatorBot from "../bots/grab-coordinator-bot";
import grabBotComputers from "../computers/grab-bot-computers";

type Params = {
    /**
     * The user the worker's run is for: the super admin, whose conversation
     * shows the card and hears how it ended.
     */
    user_id: number | string;
    bot_id: number | string;
    session_id: number | string;
    workspace_id?: number | string | null;
    /**
     * The computer it is about: one the worker reaches where it runs.
     */
    computer_id?: number | string | null;
    title: string;
    request: string;
    reason: string;
};

/**
 * Records a worker's request to the coordinator, pending until the super
 * admin approves it from its card. Only the super admin's own runs ask:
 * they are the one who decides, in the conversation the card goes up in.
 * Nothing reaches the coordinator before they approve. Returns the
 * request's id. Throws an `AppError` the bot is told.
 */
export default async function createCoordinatorRequest({ user_id, bot_id, session_id, workspace_id, computer_id, title, request, reason }: Params) {
    const bot = (
        await BunSQLite.sql<BUN_SQLITE_COBBLE_BOTS>({ sql: `SELECT id, name, kind FROM bots WHERE id = ? LIMIT 1`, values: [Number(bot_id)] })
    ).payload?.[0];

    if ((await grabCrewRole({ user_id })) != "super_admin") {
        throw new AppError(`Only the super admin's conversations can ask the coordinator. Tell the user what you need and why; the super admin can ask for it.`);
    }

    if (!bot?.id) throw new AppError(`Bot not found.`);
    if (bot.kind == "coordinator") throw new AppError(`You are the coordinator: do it yourself.`);

    const coordinator = await grabCoordinatorBot();

    if (!coordinator?.id) {
        throw new AppError(`There's no coordinator to ask. Tell the user what you need and why.`);
    }

    if (computer_id) {
        const computers = await grabBotComputers({ bot_id: bot.id, workspace_id: workspace_id ? Number(workspace_id) : null });

        if (!computers.some((computer) => Number(computer.id) == Number(computer_id))) {
            throw new AppError(`You don't reach computer #${Number(computer_id)} here. Name one of your own computers, or leave computer_id out.`);
        }
    }

    const now = Date.now();
    const open = (
        await BunSQLite.sql<BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS>({
            sql: `SELECT id, title FROM coordinator_requests
                WHERE bot_id = ? AND (status = 'approved' OR (status = 'pending' AND expires_at > ?))
                ORDER BY id ASC`,
            values: [bot.id, now],
        })
    ).payload || [];
    const same = open.find((row) => (row.title || "").trim().toLowerCase() == title.trim().toLowerCase());

    if (same?.id) {
        throw new AppError(
            `You already asked for this (request #${same.id}, "${same.title}") and it isn't settled yet. Don't ask again: end your reply saying what you're waiting for; you're woken with how it ended.`,
        );
    }

    if (open.length >= AppData.CoordinatorRequestMaxOpenPerBot) {
        throw new AppError(
            `You already have ${open.length} requests to the coordinator open (${open.map((row) => `#${row.id}`).join(", ")}). Wait for those to be settled before asking for more.`,
        );
    }

    const inserted = await BunSQLite.insert<BUN_SQLITE_COBBLE_COORDINATOR_REQUESTS, (typeof BunSQLiteTables)[number]>({
        table: "coordinator_requests",
        data: [
            {
                title: title.trim(),
                request: request.trim(),
                reason: reason.trim(),
                status: "pending",
                expires_at: now + AppData.CoordinatorRequestTtlMs,
                user_id: Number(user_id),
                bot_id: bot.id,
                session_id: Number(session_id),
                workspace_id: Number(workspace_id) || undefined,
                computer_id: Number(computer_id) || undefined,
                created_at: now,
                updated_at: now,
            },
        ],
    });
    const request_id = Number(inserted.singleRes?.id || inserted.postInsertReturn?.insertId) || 0;

    if (!inserted.success || !request_id) throw new Error(`Couldn't record the request: ${inserted.msg}`);

    return { request_id };
}
