import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import { BotProcessData } from "@/src/data/bot-process-data";
import type { BotProcessView } from "@/src/types";

type Params = {
    bot_id: number | string;
    user_id: number | string;
};

/**
 * A user's background processes with a bot: the running ones first, then the
 * last few that ended, without their output (`process-output` reads that).
 */
export default async function grabBotProcessViews({ bot_id, user_id }: Params): Promise<BotProcessView[]> {
    const rows =
        (
            await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_PROCESSES & { computer_name: string | null; workspace_name: string | null }>({
                sql: `SELECT p.id, p.title, p.command, p.status, p.exit_code, p.started_at, p.finished_at, p.computer_id, p.stopped_by,
                        c.name AS computer_name, w.name AS workspace_name
                    FROM bot_processes p
                    LEFT JOIN computers c ON c.id = p.computer_id
                    LEFT JOIN workspaces w ON w.id = p.workspace_id
                    WHERE p.bot_id = ? AND p.user_id = ? AND (p.status = 'running' OR p.finished_at > ?)
                    ORDER BY p.status = 'running' DESC, p.id DESC LIMIT ?`,
                values: [
                    Number(bot_id),
                    Number(user_id),
                    Date.now() - BotProcessData.RecentMs,
                    BotProcessData.MaxRunning + BotProcessData.RecentCount,
                ],
            })
        ).payload || [];

    return rows.map((row) => ({
        id: Number(row.id),
        title: row.title || "Background process",
        command: row.command || "",
        status: row.status || "running",
        exit_code: typeof row.exit_code == "number" ? row.exit_code : null,
        started_at: Number(row.started_at),
        finished_at: Number(row.finished_at) || null,
        computer_name: row.computer_name || `Computer ${row.computer_id}`,
        workspace_name: row.workspace_name || null,
    }));
}
