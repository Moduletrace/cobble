import type { BUN_SQLITE_COBBLE_CRON_JOBS } from "@/db/types/db";

type Params<T extends BUN_SQLITE_COBBLE_CRON_JOBS> = {
    /**
     * The bot's schedules for this user.
     */
    cron_jobs: T[];
    title: string;
    instructions: string;
    /**
     * Its cron expression, or empty for a one-off.
     */
    schedule: string;
    /**
     * A one-off's time: its twin is a one-off at the same time.
     */
    run_at?: number | null;
    /**
     * Where the new one would run: only schedules there can be its twin.
     */
    workspace_id?: number | string | null;
};

const normalize = (text?: string | null) => (text || "").trim().replace(/\s+/g, " ").toLowerCase();

/**
 * The schedule a new one would duplicate, if any: same place and either
 * the same title, or the same timing (expression, or a one-off's time) and
 * brief.
 */
export default function findDuplicateCronJob<T extends BUN_SQLITE_COBBLE_CRON_JOBS>({
    cron_jobs,
    title,
    instructions,
    schedule,
    run_at,
    workspace_id,
}: Params<T>) {
    return (
        cron_jobs.find(
            (cron_job) =>
                Number(cron_job.workspace_id || 0) == Number(workspace_id || 0) &&
                (normalize(cron_job.title) == normalize(title) ||
                    (normalize(cron_job.schedule) == normalize(schedule) &&
                        Number(cron_job.run_at || 0) == Number(run_at || 0) &&
                        normalize(cron_job.instructions) == normalize(instructions))),
        ) || null
    );
}
