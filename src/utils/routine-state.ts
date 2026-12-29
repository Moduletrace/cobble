import type { CronJobWithNames } from "@/src/types";

type Params = {
    cron_job: CronJobWithNames;
};

/**
 * Where a routine stands: whether it needs a new time (a one-off whose run
 * didn't succeed), and the word for it when it isn't on. No label while it
 * is on.
 */
export default function routineState({ cron_job }: Params) {
    const runs = Number(cron_job.run_count || 0);
    const done = Boolean(cron_job.max_runs && runs >= cron_job.max_runs);
    const needs_time = Boolean(cron_job.run_at && !cron_job.enabled && (runs > 0 || cron_job.last_error));

    return {
        needs_time,
        label: cron_job.enabled ? undefined : needs_time ? "Needs a new time" : done ? "Done" : "Paused",
    };
}
