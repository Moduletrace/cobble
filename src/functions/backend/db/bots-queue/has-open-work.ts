import BunSQLite from "@moduletrace/bun-sqlite";
import runningProcessSql from "../bot-processes/running-process-sql";
import openWorkSql from "./open-work-sql";

type Params = {
    bot_id: number | string;
    session_id: number | string;
    /**
     * The run asking the question (`openWorkSql`). A task run's own job is
     * open while it works, so without this its report could count itself.
     */
    exclude_job_id?: number | string;
};

/**
 * A run of the bot's in this session, a job it handed over from here, or
 * a request it asked from here (of the crew or of the coordinator), or a
 * background process it started from here, still open: its result is still to come. A
 * plan step is an ordinary reply job carrying `params.plan_id`, so it
 * counts too - an honest "step 2 is running" line is not a false claim
 * while that step works (L5). Shared by the reply review gate and the crew
 * request lifecycle, so both read "work is still open" the same way.
 */
export default async function hasOpenWork({ bot_id, session_id, exclude_job_id }: Params): Promise<boolean> {
    const jobs = await BunSQLite.sql<{ id: number }>(openWorkSql({ bot_id, session_id, exclude_job_id }));

    if (jobs.payload?.[0]) return true;

    const asks = await BunSQLite.sql<{ id: number }>({
        sql: `SELECT id FROM bot_asks WHERE status IN ('pending', 'working') AND requester_bot_id = ? AND origin_session_id = ? LIMIT 1`,
        values: [Number(bot_id), Number(session_id)],
    });

    if (asks.payload?.[0]) return true;

    /**
     * A request it made of the coordinator from here, still on its card or
     * with the coordinator: how it ends comes back to this conversation.
     */
    const requests = await BunSQLite.sql<{ id: number }>({
        sql: `SELECT id FROM coordinator_requests
            WHERE bot_id = ? AND session_id = ? AND (status = 'approved' OR (status = 'pending' AND expires_at > ?)) LIMIT 1`,
        values: [Number(bot_id), Number(session_id), Date.now()],
    });

    if (requests.payload?.[0]) return true;

    /**
     * A background process it started from here: how it ends comes back too.
     */
    const processes = await BunSQLite.sql<{ id: number }>(runningProcessSql({ bot_id, session_id }));

    return Boolean(processes.payload?.[0]);
}
