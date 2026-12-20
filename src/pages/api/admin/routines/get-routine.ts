import userAuth from "@/src/functions/backend/auth/user-auth";
import grabUserCronJob from "@/src/functions/backend/db/cron-jobs/grab-user-cron-job";
import AppError from "@/src/utils/app-error";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { CronJobWithNames } from "@/src/types";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * One of the session user's routines, for the row pinned above the thread
 * a routine's runs leave their messages in.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<CronJobWithNames>> = async ({ req }) => {
    try {
        if (req.method != "GET") throw new AppError(`Method not allowed`);

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        const cron_job_id = Number(new URL(req.url).searchParams.get("cron_job_id")) || 0;

        if (!cron_job_id) throw new AppError(`No routine given.`);

        return { success: true, singleRes: await grabUserCronJob({ user_id: user.id, cron_job_id }) };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
