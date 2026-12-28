import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_BOT_PROCESSES } from "@/db/types/db";
import { BotProcessData } from "@/src/data/bot-process-data";
import reportBotProcess from "@/src/functions/backend/db/bot-processes/report-bot-process";
import { logError } from "@/src/functions/backend/logger";
import checkBotProcess from "./check-bot-process";

type Watched = BUN_SQLITE_COBBLE_BOT_PROCESSES & { connection: string | null };

/**
 * The processes being looked at, so a slow computer never holds up the
 * others or gets asked twice, and when each SSH one was last looked at.
 */
const busy = new Set<number>();
const looked_at = new Map<number, number>();

/**
 * Watches bots' background processes (`bot_processes`): every
 * `BotProcessData.PollMs` it looks at the running ones on their computers,
 * and tells the bot of each one that ended. The only reporter, so a process
 * is reported once whoever saw it end. Gated in production to the
 * `MAIN_SERVER` container, like the bots queue it wakes.
 */
export default async function botProcesses() {
    if (process.env.NODE_ENV == "production" && !process.env.MAIN_SERVER) return;

    await poll();
}

async function poll() {
    try {
        const rows =
            (
                await BunSQLite.sql<Watched>({
                    sql: `SELECT p.*, c.connection FROM bot_processes p LEFT JOIN computers c ON c.id = p.computer_id
                        WHERE (p.status = 'running' AND (p.checked_at IS NOT NULL OR p.started_at < ?))
                            OR (p.status <> 'running' AND p.reported_at IS NULL AND p.finished_at > ?)`,
                    values: [Date.now() - BotProcessData.StartGraceMs, Date.now() - BotProcessData.ReportRetryMs],
                })
            ).payload || [];

        for (const row of rows) {
            const id = Number(row.id);

            if (busy.has(id)) continue;

            if (row.status == "running" && row.connection == "ssh") {
                if (Date.now() - (looked_at.get(id) || 0) < BotProcessData.SshCheckMs) continue;

                looked_at.set(id, Date.now());
            }

            busy.add(id);
            void work({ row }).finally(() => busy.delete(id));
        }
    } catch (error) {
        await logError({ title: "Background processes couldn't be read", error }).catch(() => {});
    } finally {
        setTimeout(poll, BotProcessData.PollMs);
    }
}

async function work({ row }: { row: Watched }) {
    try {
        if (row.status == "running") {
            await checkBotProcess({ process: row });

            return;
        }

        looked_at.delete(Number(row.id));
        await reportBotProcess({ process: row });
    } catch (error) {
        await logError({
            title: `Background process #${row.id} couldn't be ${row.status == "running" ? "checked" : "reported"}`,
            error,
        }).catch(() => {});
    }
}
