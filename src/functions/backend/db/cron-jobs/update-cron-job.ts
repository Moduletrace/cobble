import BunSQLite from "@moduletrace/bun-sqlite";
import AppError from "@/src/utils/app-error";
import checkRoutineRunAt from "@/src/utils/check-routine-run-at";
import nextCronRun from "@/src/utils/next-cron-run";
import grabUserCronJob from "./grab-user-cron-job";

type Params = {
    user_id: number | string;
    cron_job_id: number | string;
    /**
     * Only if it's this bot's (a bot managing its own schedules).
     */
    bot_id?: number | string;
    /**
     * Only if it runs in that workspace (a run working there).
     */
    workspace_id?: number | string | null;
    /**
     * Only the fields given are changed. `max_runs: null` runs it until
     * it's stopped. A `schedule` makes it repeat; a `run_at` (unix ms)
     * makes it a one-off at that time and turns it on, which is how a
     * one-off whose run failed is rescheduled.
     */
    data: {
        title?: string;
        instructions?: string;
        schedule?: string;
        run_at?: number;
        enabled?: boolean;
        max_runs?: number | null;
    };
};

/**
 * Changes one of the user's schedules. A new schedule, or turning it back
 * on, counts the next run from now; turning a finished one back on (all
 * its `max_runs` done) starts its count over. A one-off is turned back on
 * only while its time is still ahead; once that has passed it needs a new
 * `run_at`. Returns the schedule.
 */
export default async function updateCronJob({ user_id, cron_job_id, bot_id, workspace_id, data }: Params) {
    const cron_job = await grabUserCronJob({ user_id, cron_job_id, bot_id, workspace_id });

    if (data.run_at && data.schedule?.trim()) {
        throw new AppError(`Give a schedule or a one-off time, not both.`);
    }

    const now = Date.now();
    const schedule = data.schedule?.trim() || cron_job.schedule || "";
    const to_repeating = Boolean(data.schedule?.trim()) && Boolean(cron_job.run_at);
    const schedule_changed =
        Boolean(data.schedule?.trim()) && (schedule != cron_job.schedule || to_repeating);
    const one_off = data.run_at ? true : schedule_changed ? false : Boolean(cron_job.run_at);
    const enabled = data.enabled ?? (data.run_at ? true : Boolean(cron_job.enabled));
    const turned_on = enabled && !cron_job.enabled;
    const max_runs = data.max_runs === undefined ? cron_job.max_runs || null : data.max_runs;

    const sets: string[] = [];
    const values: (string | number | null)[] = [];

    const set = (field: string, value: string | number | null) => {
        sets.push(`${field} = ?`);
        values.push(value);
    };

    if (data.title !== undefined) set("title", data.title);
    if (data.instructions !== undefined) set("instructions", data.instructions);
    if (data.max_runs !== undefined && !one_off) set("max_runs", data.max_runs);
    if (data.enabled !== undefined || data.run_at) set("enabled", enabled ? 1 : 0);

    if (data.run_at) {
        const run_at = checkRoutineRunAt({ run_at: data.run_at, now });

        set("schedule", "");
        set("run_at", run_at);
        set("next_run_at", run_at);
        set("max_runs", null);
        set("run_count", 0);
        set("last_error", null);
    } else if (schedule_changed || (turned_on && !one_off)) {
        const next_run_at = nextCronRun({ schedule, check_interval: schedule_changed });

        if (!next_run_at) {
            throw new AppError(`"${schedule}" never runs.`);
        }

        set("schedule", schedule);
        set("run_at", null);
        set("next_run_at", next_run_at);
        set("last_error", null);

        if (turned_on && max_runs && Number(cron_job.run_count || 0) >= max_runs) {
            set("run_count", 0);
        }
    } else if (turned_on && one_off) {
        const run_at = Number(cron_job.run_at);

        if (run_at <= now) {
            throw new AppError(
                `${cron_job.title || "This routine"} was set to run once at ${new Date(run_at).toISOString()}, which has passed. Give it a new time to run it again.`,
            );
        }

        set("next_run_at", run_at);
        set("run_count", 0);
        set("last_error", null);
    }

    if (!sets.length) return cron_job;

    set("updated_at", now);

    const res = await BunSQLite.sql({
        sql: `UPDATE cron_jobs SET ${sets.join(", ")} WHERE id = ?`,
        values: [...values, cron_job.id!],
    });

    if (!res.success) {
        throw new Error(`Couldn't update the schedule: ${res.error}`);
    }

    return await grabUserCronJob({ user_id, cron_job_id: cron_job.id!, bot_id, workspace_id });
}
