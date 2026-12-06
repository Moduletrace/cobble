type Params = {
    /**
     * Unix ms.
     */
    at: number;
};

/**
 * A moment as a `datetime-local` input's value (`2026-12-07T14:30`), in
 * the browser's own time zone, which is how that input reads it back.
 */
export default function datetimeLocalValue({ at }: Params) {
    const date = new Date(at);
    const pad = (n: number) => String(n).padStart(2, "0");

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
