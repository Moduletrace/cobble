import AppError from "./app-error";

type Params = {
    /**
     * An ISO 8601 date and time, as a bot writes a one-off's time.
     */
    run_at: string;
};

/**
 * A one-off routine's time from a bot, in unix ms. Without an offset the
 * time is read as UTC, the way every schedule is. Throws an `AppError`
 * for text that isn't a date.
 */
export default function parseRunAt({ run_at }: Params) {
    const text = run_at.trim();
    const has_offset = /(z|[+-]\d{2}:?\d{2})$/i.test(text);
    const has_time = /\d{2}:\d{2}/.test(text);
    const ms = Date.parse(has_time && !has_offset ? `${text}Z` : text);

    if (!Number.isFinite(ms)) {
        throw new AppError(`"${run_at}" isn't a date and time. Use ISO 8601 with its offset, e.g. "2026-10-21T14:30:00Z".`);
    }

    return ms;
}
