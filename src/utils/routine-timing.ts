import type { BUN_SQLITE_COBBLE_CRON_JOBS } from "@/db/types/db";
import describeCronSchedule from "./describe-cron-schedule";

type Params = {
    cron_job: Pick<BUN_SQLITE_COBBLE_CRON_JOBS, "schedule" | "run_at">;
};

/**
 * When a routine runs, in UTC: `once at 2026-12-07 14:30 UTC` for a
 * one-off (`run_at`), else in words with its cron expression, `Every weekday
 * at 09:00 UTC (0 9 * * MON-FRI)`, or that alone when it has no plain words.
 */
export default function routineTiming({ cron_job }: Params) {
    if (cron_job.run_at) {
        return `once at ${new Date(Number(cron_job.run_at)).toISOString().slice(0, 16).replace("T", " ")} UTC`;
    }

    const schedule = cron_job.schedule || "";
    const words = describeCronSchedule({ schedule });

    return words ? `${words} (${schedule})` : `${schedule} UTC`;
}
