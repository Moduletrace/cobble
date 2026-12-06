import AppError from "./app-error";

type Params = {
    /**
     * Unix ms the one-off routine should run at.
     */
    run_at: number;
    now?: number;
};

/**
 * A one-off routine's time, checked: a real moment that hasn't passed.
 * Throws an `AppError` the user or bot can act on otherwise.
 */
export default function checkRoutineRunAt({ run_at, now = Date.now() }: Params) {
    if (!Number.isFinite(run_at) || run_at <= 0) {
        throw new AppError(`Pick a date and time for the routine to run.`);
    }

    if (run_at <= now) {
        throw new AppError(
            `${new Date(run_at).toISOString()} has already passed (it's ${new Date(now).toISOString()} now). Pick a time in the future.`,
        );
    }

    return Math.round(run_at);
}
