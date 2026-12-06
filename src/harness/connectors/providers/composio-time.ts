/**
 * A time Composio gives as an ISO string (or, sometimes, unix ms or
 * seconds) as unix ms, or undefined when it can't be read. A raw ISO string
 * stored as a session's expiry read as NaN, so no cached session was ever
 * reused and every run opened a new one.
 */
export default function composioTime({ value }: { value: unknown }): number | undefined {
    if (value == null || value === "") return undefined;

    if (typeof value == "number" && Number.isFinite(value)) return value < 1e12 ? value * 1000 : value;

    const parsed = Date.parse(String(value));

    return Number.isFinite(parsed) ? parsed : undefined;
}
