import { parseCronField, type CronField } from "./parse-cron-field";

type Params = {
    /**
     * 5 cron fields or a nickname like `@daily`, in UTC.
     */
    schedule: string;
};

const Nicknames: Record<string, string> = {
    "@yearly": "0 0 1 1 *",
    "@annually": "0 0 1 1 *",
    "@monthly": "0 0 1 * *",
    "@weekly": "0 0 * * 0",
    "@daily": "0 0 * * *",
    "@midnight": "0 0 * * *",
    "@hourly": "0 * * * *",
};

const Weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const Months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

/**
 * How many times or days are still read as a list; past that the
 * expression says it better.
 */
const ListMax = 6;

/**
 * A cron schedule in plain English: `0 6 * * *` is "Every day at 06:00 UTC",
 * `0 9 * * MON-FRI` "Every weekday at 09:00 UTC". Null for one that isn't
 * valid or that words wouldn't make clearer, so nothing is ever guessed.
 */
export default function describeCronSchedule({ schedule }: Params): string | null {
    const text = schedule.trim();
    const fields = (Nicknames[text.toLowerCase()] || text).split(/\s+/);

    if (fields.length != 5) return null;

    const minute = parseCronField({ text: fields[0]!, min: 0, max: 59 });
    const hour = parseCronField({ text: fields[1]!, min: 0, max: 23 });
    const day = parseCronField({ text: fields[2]!, min: 1, max: 31 });
    const month = parseCronField({ text: fields[3]!, min: 1, max: 12, names: Months });
    const weekday = parseCronField({ text: fields[4]!, min: 0, max: 7, names: Weekdays });

    if (!minute || !hour || !day || !month || !weekday) return null;

    const time = describeTime({ minute, hour });
    const days = describeDays({ day, month, weekday });

    if (!time || !days) return null;

    if (time.at) return `${capital(days)} at ${time.at} UTC`;

    return capital(days == "every day" ? time.every! : `${time.every}, ${days}`);
}

/**
 * `at` for set times of the day, `every` for a run that keeps coming back.
 */
function describeTime({ minute, hour }: { minute: CronField; hour: CronField }): { at?: string; every?: string } | null {
    const minutes = minute.values;
    const hours = hour.values;
    const first = minutes[0]!;

    if (!hour.all && minutes.length * hours.length <= ListMax && !isEvenStep({ field: hour, size: 24 })) {
        const run = minutes.length == 1 && hours.length > 3 && isRange(hours);

        if (!run) return { at: list(hours.flatMap((h) => minutes.map((m) => clock({ h, m })))) };
    }

    const gap = minute.all ? "every minute" : null;
    const step = minute.step && isEvenStep({ field: minute, size: 60 }) ? `every ${minute.step} minutes` : gap;

    if (minutes.length > 1) {
        if (!step) return null;
        if (hour.all) return { every: step };
        if (!isRange(hours)) return null;

        return {
            every: `${step} from ${clock({ h: hours[0]!, m: first })} to ${clock({ h: hours.at(-1)!, m: minutes.at(-1)! })} UTC`,
        };
    }

    if (hour.all) return { every: first ? `every hour at ${first} minute${first == 1 ? "" : "s"} past` : "every hour" };

    if (isEvenStep({ field: hour, size: 24 })) {
        return { every: `every ${hour.step} hours from ${clock({ h: 0, m: first })} UTC` };
    }

    if (!isRange(hours)) return null;

    return { every: `every hour from ${clock({ h: hours[0]!, m: first })} to ${clock({ h: hours.at(-1)!, m: first })} UTC` };
}

function describeDays({ day, month, weekday }: { day: CronField; month: CronField; weekday: CronField }): string | null {
    const months = month.all ? "" : names({ values: month.values.map((it) => it - 1), from: Months });

    if (day.all && weekday.all) return months ? `every day in ${months}` : "every day";

    /**
     * Cron runs on either when both are set, but a stepped star there is
     * read differently from one cron to the next.
     */
    if (!day.all && !weekday.all && (day.star || weekday.star)) return null;

    const on_weekdays = weekday.all ? "" : describeWeekdays({ weekday });

    if (day.all) return months ? `${on_weekdays} in ${months}` : on_weekdays;

    if (day.values.length > ListMax && !isRange(day.values)) return null;

    const dates =
        day.values.length > 2 && isRange(day.values)
            ? `${ordinal(day.values[0]!)} to ${ordinal(day.values.at(-1)!)}`
            : list(day.values.map(ordinal));
    const on_dates = `on the ${dates} of ${months || "every month"}`;

    if (!on_weekdays) return on_dates;
    if (months) return null;

    return `${on_dates} and ${on_weekdays}`;
}

function describeWeekdays({ weekday }: { weekday: CronField }) {
    /**
     * Sunday is 0 or 7, and reads last.
     */
    const values = [...new Set(weekday.values.map((it) => it || 7))].sort((a, b) => a - b);

    if (values.length == 7) return "every day";
    if (values.join() == "1,2,3,4,5") return "every weekday";

    return `every ${names({ values: values.map((it) => it % 7), from: Weekdays, range: isRange(values) })}`;
}

function names({ values, from, range = isRange(values) }: { values: number[]; from: string[]; range?: boolean }) {
    const words = values.map((it) => from[it]!);

    return words.length > 2 && range ? `${words[0]} to ${words.at(-1)}` : list(words);
}

function isRange(values: number[]) {
    return values.every((it, i) => !i || it == values[i - 1]! + 1);
}

/**
 * A stepped star whose gap is the same across the hour or day.
 */
function isEvenStep({ field, size }: { field: CronField; size: number }) {
    return Boolean(field.star && field.step && field.step > 1 && field.step < size && size % field.step == 0);
}

function list(words: string[]) {
    return words.length < 2 ? words.join() : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

function clock({ h, m }: { h: number; m: number }) {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function ordinal(n: number) {
    const teen = n > 10 && n < 14;

    return `${n}${teen ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;
}

function capital(text: string) {
    return text.charAt(0).toUpperCase() + text.slice(1);
}
