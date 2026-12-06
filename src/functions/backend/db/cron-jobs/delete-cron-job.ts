import deleteCronJobRows from "./delete-cron-job-rows";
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
};

/**
 * Deletes one of the user's schedules. A run already queued carries on.
 * The sessions its runs held stay, as the user's own threads (they're
 * ordinary sessions once no routine owns them).
 */
export default async function deleteCronJob({ user_id, cron_job_id, bot_id, workspace_id }: Params) {
    const cron_job = await grabUserCronJob({ user_id, cron_job_id, bot_id, workspace_id });

    await deleteCronJobRows({ cron_job_id: Number(cron_job.id) });

    return cron_job;
}