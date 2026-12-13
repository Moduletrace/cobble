export type ClosingFailure = {
    /**
     * The note the loop told the model when the answer went unsent.
     */
    note: string;
    /**
     * The failure line the user would have read.
     */
    reason: string;
    /**
     * The attempt that failed, counted from 1.
     */
    attempt: number;
};

type Params = {
    /**
     * `params.closing_failure` as the job carries it.
     */
    value: unknown;
};

/**
 * A reply job's `params.closing_failure` (`recordClosingRetry`), or null
 * when it carries none or something unreadable.
 */
export default function readClosingFailure({ value }: Params): ClosingFailure | null {
    if (!value || typeof value !== "object") return null;

    const { note, reason, attempt } = value as Record<string, unknown>;

    if (typeof note !== "string" || !note.trim()) return null;

    return {
        note,
        reason: typeof reason === "string" ? reason : "",
        attempt: Number(attempt) || 1,
    };
}
