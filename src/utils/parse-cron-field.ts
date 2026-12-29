export type CronField = {
    /**
     * Every value it matches, in order.
     */
    values: number[];
    /**
     * Matches everything.
     */
    all: boolean;
    /**
     * Written as a star, stepped or not.
     */
    star: boolean;
    /**
     * The step of a field that is one stepped part.
     */
    step?: number;
};

type Params = {
    text: string;
    min: number;
    max: number;
    /**
     * Full names of the values from `min` on, matched whole or by their
     * first three letters.
     */
    names?: string[];
};

/**
 * One field of a cron expression (`*`, `5`, `1-5`, `MON,FRI`, `*` + `/15`) as
 * the values it matches. Null when it isn't valid.
 */
export function parseCronField({ text, min, max, names = [] }: Params): CronField | null {
    const parts = text.split(",");
    const values = new Set<number>();
    let step: number | undefined;

    const read = (word: string) => {
        const lower = word.toLowerCase();
        const named = names.findIndex((name) => [name.toLowerCase(), name.slice(0, 3).toLowerCase()].includes(lower));
        const value = named >= 0 ? named + min : /^\d+$/.test(word) ? Number(word) : NaN;

        return value >= min && value <= max ? value : null;
    };

    for (const part of parts) {
        const [range = "", every, ...rest] = part.split("/");

        if (rest.length || (every !== undefined && !/^[1-9]\d*$/.test(every))) return null;

        const [low = "", high, ...more] = range.split("-");
        const start = range == "*" ? min : read(low);
        const end = range == "*" ? max : high !== undefined ? read(high) : every ? max : start;

        if (more.length || start === null || end === null || end < start) return null;

        for (let value = start; value <= end; value += Number(every || 1)) values.add(value);

        if (parts.length == 1 && every) step = Number(every);
    }

    return {
        values: [...values].sort((a, b) => a - b),
        all: values.size == max - min + 1,
        star: text.startsWith("*"),
        step,
    };
}
