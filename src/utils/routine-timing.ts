import type { BUN_SQLITE_COBBLE_CRON_JOBS } from "@/db/types/db";

type Params = {
    cron_job: Pick<BUN_SQLITE_COBBLE_CRON_JOBS, "schedule" | "run_at">;
};

/**
 * When a routine runs, in UTC: `once at 2026-12-07 14:30 UTC` for a
 * one-off (`run_at`), else its cron expression, `0 9 * * MON-FRI UTC`.
 */
export default function routineTiming({ cron_job }: Params) {
    if (cron_job.run_at) {
        return `once at ${new Date(Number(cron_job.run_at)).toISOString().slice(0, 16).replace("T", " ")} UTC`;
    }

    return `${cron_job.schedule || ""} UTC`;
}
