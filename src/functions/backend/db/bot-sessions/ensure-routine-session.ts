import type { BUN_SQLITE_COBBLE_CRON_JOBS } from "@/db/types/db";
import BunSQLite from "@moduletrace/bun-sqlite";
import { grabBotSessionMaxMessages } from "../app-settings/grab-bot-session-max-messages";
import activateBotSession from "./activate-bot-session";
import ensureRoutineThread from "./ensure-routine-thread";
import grabUserBotSession from "./grab-user-bot-session";
import rollOverLinkedSession from "./roll-over-linked-session";

type Params = {
    cron_job: BUN_SQLITE_COBBLE_CRON_JOBS;
};

/**
 * The session a routine's run works in: the routine's own thread, never
 * another conversation. It takes the conversation over like a hook, so the
 * user sees the run and can chat there: found or made closed
 * (`ensureRoutineThread`), then activated (`activateBotSession`). Once it's full
 * (`grabBotSessionMaxMessages`) it carries on in a new linked session
 * (`rollOverLinkedSession`), activated too. Returns the session's id.
 */
export default async function ensureRoutineSession({ cron_job }: Params): Promise<number> {
    const user_id = cron_job.user_id!;
    const bot_id = Number(cron_job.bot_id);
    const workspace_id = Number(cron_job.workspace_id) || null;

    let session = await ensureRoutineThread({ cron_job });

    const count =
        Number(
            (
                await BunSQLite.sql<{ n: number }>({
                    sql: `SELECT COUNT(*) AS n FROM bot_messages WHERE session_id = ?`,
                    values: [session.id!],
                })
            ).payload?.[0]?.n,
        ) || 0;

    if (count >= (await grabBotSessionMaxMessages())) {
        const next = await rollOverLinkedSession({
            session,
            user_id,
            bot_id,
            workspace_id,
        });

        const carried = next ? await grabUserBotSession({ session_id: next, user_id }) : null;

        if (carried?.id) session = carried;
    }

    if (!session?.id) {
        throw new Error(`Couldn't open a session for the routine ${cron_job.id}.`);
    }

    if (session.status != "active") {
        session = await activateBotSession({ session });
    }

    return Number(session.id);
}
