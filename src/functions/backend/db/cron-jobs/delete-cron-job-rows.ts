import BunSQLite from "@moduletrace/bun-sqlite";

type Params = {
    cron_job_id: number;
    /**
     * Only while the routine still matches this (a one-off deleting itself
     * after its run: `last_job_id` the run's job and no next run, so one
     * given a new time meanwhile is kept). The routine's sessions stay
     * attached when it no longer matches.
     */
    where?: { last_job_id: number };
};

/**
 * Deletes a routine with no access check (callers check). The sessions its
 * runs held stay, as ordinary sessions of their user. Returns whether it
 * was deleted.
 */
export default async function deleteCronJobRows({ cron_job_id, where }: Params) {
    const condition = where ? ` AND last_job_id = ? AND next_run_at IS NULL` : "";
    const condition_values = where ? [where.last_job_id] : [];

    const res = await BunSQLite.sql<{ id: number }>({
        sql: `DELETE FROM cron_jobs WHERE id = ?${condition} RETURNING id`,
        values: [cron_job_id, ...condition_values],
    });

    if (!res.success) {
        throw new Error(`Couldn't delete the schedule: ${res.error}`);
    }

    if (!res.payload?.[0]) return false;

    const detached = await BunSQLite.sql({
        sql: `UPDATE bot_sessions SET routine_id = NULL, updated_at = ? WHERE routine_id = ?`,
        values: [Date.now(), cron_job_id],
    });

    if (!detached.success) {
        throw new Error(`Couldn't detach the routine's sessions: ${detached.error}`);
    }

    return true;
}
