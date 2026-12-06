import BunSQLite from "@moduletrace/bun-sqlite";
import { AppData } from "@/src/data/app-data";
import settleOneOffCronJob from "./settle-one-off-cron-job";

type Params = {
    now?: number;
};

type Row = {
    id: number;
    last_job_id: number | null;
    job_status: string | null;
};

/**
 * Settles the one-off routines whose run ended without its handler settling
 * them: cancelled, failed by a Stop that ran out of time, or lost to a
 * restart. A run that completed deletes its routine; any other end turns it
 * off for a new time. Waits `AppData.CronJobOneOffSettleGraceMs` after the
 * run ended, so the handler's own answer always comes first.
 */
export default async function settleEndedOneOffCronJobs({ now = Date.now() }: Params = {}) {
    const res = await BunSQLite.sql<Row>({
        sql: `SELECT cron_jobs.id, cron_jobs.last_job_id, bots_queue.status AS job_status
            FROM cron_jobs
            LEFT JOIN bots_queue ON bots_queue.id = cron_jobs.last_job_id
            WHERE cron_jobs.run_at IS NOT NULL AND cron_jobs.enabled = 1 AND cron_jobs.next_run_at IS NULL
                AND cron_jobs.last_job_id IS NOT NULL
                AND (
                    bots_queue.id IS NULL
                    OR (
                        bots_queue.status NOT IN ('pending', 'processing')
                        AND COALESCE(bots_queue.finished_at, bots_queue.updated_at) < ?
                    )
                )`,
        values: [now - AppData.CronJobOneOffSettleGraceMs],
    });

    for (const row of res.payload || []) {
        await settleOneOffCronJob({
            cron_job_id: row.id,
            job_id: Number(row.last_job_id),
            failure: row.job_status == "completed" ? undefined : `Its run ended without finishing.`,
        });
    }
}
