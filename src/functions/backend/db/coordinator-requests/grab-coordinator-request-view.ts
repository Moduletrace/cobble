import BunSQLite from "@moduletrace/bun-sqlite";
import type { CoordinatorRequestStatus } from "@/src/dict/coordinator-request-dict";
import type { CoordinatorRequestView } from "@/src/types";
import grabCrewRole from "../access/grab-crew-role";
import grabCoordinatorRequest from "./grab-coordinator-request";

type Params = {
    request_id: number | string;
    user_id: number | string;
};

/**
 * A worker's request to the coordinator as its card shows it: the bot's
 * words beside what the app knows (whom it works for, where, which
 * computer), and whether the reader may decide it (the super admin only).
 */
export default async function grabCoordinatorRequestView({ request_id, user_id }: Params): Promise<CoordinatorRequestView> {
    const row = await grabCoordinatorRequest({ request_id, user_id });
    const [names, role] = await Promise.all([
        BunSQLite.sql<{ bot_name: string | null; first_name: string | null; last_name: string | null; username: string | null; workspace_name: string | null; computer_name: string | null }>({
            sql: `SELECT b.name AS bot_name, u.first_name, u.last_name, u.username, w.name AS workspace_name, c.name AS computer_name
                FROM coordinator_requests r
                LEFT JOIN bots b ON b.id = r.bot_id
                LEFT JOIN users u ON u.id = r.user_id
                LEFT JOIN workspaces w ON w.id = r.workspace_id
                LEFT JOIN computers c ON c.id = r.computer_id
                WHERE r.id = ?`,
            values: [Number(row.id)],
        }),
        grabCrewRole({ user_id }),
    ]);
    const named = names.payload?.[0];
    const status = (row.status || "pending") as CoordinatorRequestStatus;
    const expires_at = Number(row.expires_at) || 0;

    return {
        id: Number(row.id),
        title: row.title || "",
        request: row.request || "",
        reason: row.reason || "",
        status,
        expired: status == "pending" && expires_at < Date.now(),
        expires_at,
        answer: row.answer || "",
        bot_id: Number(row.bot_id),
        bot_name: named?.bot_name || "The bot",
        user_name: [named?.first_name, named?.last_name].filter(Boolean).join(" ") || named?.username || `user ${Number(row.user_id)}`,
        workspace_name: row.workspace_id ? named?.workspace_name || `workspace ${Number(row.workspace_id)}` : null,
        computer_name: row.computer_id ? `${named?.computer_name || "computer"} (#${Number(row.computer_id)})` : null,
        can_decide: role == "super_admin",
        created_at: Number(row.created_at) || 0,
    };
}
