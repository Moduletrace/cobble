import BunSQLite from "@moduletrace/bun-sqlite";
import deleteCronJobRows from "./delete-cron-job-rows";

type Params = {
    cron_job_id: number;
    /**
     * The one-off's run: only its latest run settles it, and only while it
     * hasn't been given a new time since.
     */
    job_id: number;
    /**
     * Why the run didn't succeed. Left out for a run that did.
     */
    failure?: string;
};

/**
 * Ends a one-off routine's run. A run that succeeded deletes the routine
 * (its thread stays, as an ordinary session). One that failed, was stopped
 * or ran out of steps turns it off with why in `last_error`, until the user
 * gives it a new time. Returns whether it was deleted.
 */
export default async function settleOneOffCronJob({ cron_job_id, job_id, failure }: Params) {
    if (!failure) {
        return await deleteCronJobRows({ cron_job_id, where: { last_job_id: job_id } });
    }

    await BunSQLite.sql({
        sql: `UPDATE cron_jobs SET enabled = 0, last_error = ?, updated_at = ?
            WHERE id = ? AND last_job_id = ? AND run_at IS NOT NULL AND next_run_at IS NULL`,
        values: [`${failure} Give it a new time to run it again.`, Date.now(), cron_job_id, job_id],
    });

    return false;
}
