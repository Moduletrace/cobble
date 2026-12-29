import { z } from "zod";
import type { BUN_SQLITE_COBBLE_COMPUTERS } from "@/db/types/db";
import { AppData } from "@/src/data/app-data";
import createCronJob from "@/src/functions/backend/db/cron-jobs/create-cron-job";
import grabCronJobs from "@/src/functions/backend/db/cron-jobs/grab-cron-jobs";
import findDuplicateCronJob from "@/src/utils/find-duplicate-cron-job";
import parseRunAt from "@/src/utils/parse-run-at";
import describeCronJob from "@/src/utils/describe-cron-job";
import type { HarnessTool } from "../../types";

type Params = {
    user_id: number | string;
    bot_id: number | string;
    /**
     * Where the run is: the schedule runs there too.
     */
    workspace_id?: number | string | null;
    /**
     * The bot's computers where it runs, the current one first.
     */
    computers: BUN_SQLITE_COBBLE_COMPUTERS[];
};

type Args = {
    title: string;
    instructions: string;
    schedule?: string;
    run_at?: string;
    computer_id?: number;
    max_runs?: number;
};

/**
 * Lets a bot schedule work for itself (a routine, to the user): its brief
 * is queued as a task at every run, here, and the result posted in this
 * conversation. A one-off (`run_at`) runs once and deletes itself after a
 * run that succeeds.
 */
export default function createScheduleTool({ user_id, bot_id, workspace_id, computers }: Params): HarnessTool<Args> {
    const listed = computers.map((computer) => `${computer.id} (${computer.name || computer.kind})`).join(", ");

    return {
        name: "create_schedule",
        description: `Schedule work to run on its own, again and again or once (the user sees schedules as routines). At every run your instructions are queued as a task for you, ${
            workspace_id ? "in this workspace" : "in your own chat"
        }, and the result is posted here. Give either schedule (repeating) or run_at (once), never both. The schedule is a cron expression in UTC: 5 fields (minute hour day-of-month month day-of-week, e.g. "0 9 * * MON-FRI" for 09:00 UTC on weekdays, "*/30 * * * *" every 30 minutes) or a nickname (@hourly, @daily, @weekly, @monthly). The time now is at the end of this run's first message. Convert the user's local time to UTC; if you don't know their time zone, ask, and remember it. At least ${Math.round(
            AppData.CronJobMinIntervalMs / 60000,
        )} minutes between runs. For work that runs once, give run_at instead: an ISO 8601 date and time with its offset (e.g. "2026-10-21T14:30:00Z"); it runs once then and the schedule deletes itself after that run succeeds (if the run fails, it stays, off, until it's given a new time with update_schedule). ${
            computers.length
                ? `Runs use the computer you're on when they start unless you pick one: ${listed}.`
                : `You have no computer here, so runs can't use one.`
        } Write the instructions as a full brief for a future you with no memory of this chat, and as the plan the run follows: the steps in order, each naming what it produces. Runs carry the brief out without asking the user, so state the action itself ("send the summary to ..."), not a draft for them to approve, unless they asked to approve it.`,
        schema: z.object({
            title: z.string().min(1).max(80).describe(`A short label, e.g. "Morning inbox digest"`),
            instructions: z.string().min(1).max(8000),
            schedule: z.string().min(1).max(100).optional().describe("A cron expression in UTC, for work that repeats"),
            run_at: z
                .string()
                .min(1)
                .max(40)
                .optional()
                .describe('For work that runs once: an ISO 8601 date and time with its offset, e.g. "2026-10-21T14:30:00Z"'),
            computer_id: z.number().int().optional(),
            max_runs: z
                .number()
                .int()
                .positive()
                .optional()
                .describe("A repeating schedule stops after this many runs; leave out to run until stopped"),
        }),
        run: async ({ args }) => {
            if (Boolean(args.schedule) == Boolean(args.run_at)) {
                throw new Error(`Give either schedule (repeating) or run_at (once), not ${args.schedule ? "both" : "neither"}.`);
            }

            const run_at = args.run_at ? parseRunAt({ run_at: args.run_at }) : null;

            const twin = findDuplicateCronJob({
                cron_jobs: await grabCronJobs({ user_id, bot_id }),
                title: args.title,
                instructions: args.instructions,
                schedule: args.schedule || "",
                run_at,
                workspace_id,
            });

            if (twin) {
                throw new Error(
                    `This looks like a schedule you already have: ${describeCronJob({ cron_job: twin })}. Change it with update_schedule instead, or give the new one a different title if it really is separate work.`,
                );
            }

            const cron_job = await createCronJob({
                user_id,
                bot_id,
                workspace_id,
                title: args.title,
                instructions: args.instructions,
                schedule: args.schedule,
                run_at,
                computer_id: args.computer_id,
                max_runs: args.max_runs,
            });

            return `Schedule saved: ${describeCronJob({ cron_job })}. Check it with list_schedules before you confirm it to the user. Tell the user when it runs, in their time, and that they can pause or change it under Routines.`;
        },
    };
}
