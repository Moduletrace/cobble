import type { CronJobWithNames } from "@/src/types";

type Params = {
    cron_job: CronJobWithNames;
    /**
     * The bot that runs it, when the reader isn't that bot: a coordinator
     * reading the whole crew's routines. Its own chat is then named as
     * that bot's.
     */
    owner?: string;
};

/**
 * One schedule as a bot reads it: id, title, expression (or a one-off's
 * time), where it runs, its state and next run (ISO, UTC), and the last
 * error if any.
 */
export default function describeCronJob({ cron_job, owner }: Params) {
    const runs = Number(cron_job.run_count || 0);
    const one_off = Boolean(cron_job.run_at);
    const parts = [
        `#${cron_job.id} "${cron_job.title}"`,
        one_off
            ? `one-off at ${new Date(Number(cron_job.run_at)).toISOString()} (deleted once its run succeeds)`
            : `\`${cron_job.schedule}\` (UTC)`,
        cron_job.workspace_name
            ? `in the workspace ${cron_job.workspace_name}`
            : owner
              ? `in ${owner}'s own chat`
              : `in your own chat`,
        cron_job.computer_id ? `on computer ${cron_job.computer_id}` : "",
        cron_job.enabled
            ? cron_job.next_run_at
                ? `next run ${new Date(cron_job.next_run_at).toISOString()}`
                : one_off
                  ? "its run is going"
                  : "no next run"
            : one_off && (runs || cron_job.last_error)
              ? "off until it's given a new time (run_at)"
              : "paused",
        one_off ? "" : `${runs}${cron_job.max_runs ? ` of ${cron_job.max_runs}` : ""} run${runs == 1 ? "" : "s"} so far`,
        cron_job.last_error ? `last error: ${cron_job.last_error}` : "",
    ];

    return parts.filter(Boolean).join(", ");
}
