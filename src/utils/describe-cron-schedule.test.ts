import { describe, expect, test } from "bun:test";
import describeCronSchedule from "./describe-cron-schedule";

const Cases: [string, string | null][] = [
    ["0 6 * * *", "Every day at 06:00 UTC"],
    ["@daily", "Every day at 00:00 UTC"],
    ["@hourly", "Every hour"],
    ["@weekly", "Every Sunday at 00:00 UTC"],
    ["@monthly", "On the 1st of every month at 00:00 UTC"],
    ["@yearly", "On the 1st of January at 00:00 UTC"],
    ["0 9 * * MON-FRI", "Every weekday at 09:00 UTC"],
    ["0 9 * * 1-5", "Every weekday at 09:00 UTC"],
    ["30 7 * * 1,4", "Every Monday and Thursday at 07:30 UTC"],
    ["0 9 * * 5-7", "Every Friday to Sunday at 09:00 UTC"],
    ["0 9 * * 0,6", "Every Saturday and Sunday at 09:00 UTC"],
    ["0 9 * * 7", "Every Sunday at 09:00 UTC"],
    ["0 9 * * 0-6", "Every day at 09:00 UTC"],
    ["0 9,13,17 * * *", "Every day at 09:00, 13:00 and 17:00 UTC"],
    ["15 * * * *", "Every hour at 15 minutes past"],
    ["*/15 * * * *", "Every 15 minutes"],
    ["*/15 9-17 * * 1-5", "Every 15 minutes from 09:00 to 17:45 UTC, every weekday"],
    ["0 9-17 * * 1-5", "Every hour from 09:00 to 17:00 UTC, every weekday"],
    ["0 */2 * * *", "Every 2 hours from 00:00 UTC"],
    ["30 */12 * * *", "Every 12 hours from 00:30 UTC"],
    ["0 8 1,15 * *", "On the 1st and 15th of every month at 08:00 UTC"],
    ["0 8 1-7 * *", "On the 1st to 7th of every month at 08:00 UTC"],
    ["0 8 22 12 *", "On the 22nd of December at 08:00 UTC"],
    ["0 8 11 * 1", "On the 11th of every month and every Monday at 08:00 UTC"],
    ["0 8 * JAN,JUN *", "Every day in January and June at 08:00 UTC"],
    ["0 8 * 6-8 MON", "Every Monday in June to August at 08:00 UTC"],
    ["*/25 * * * *", null],
    ["0 8 */2 * 1", null],
    ["0 8 */2 * *", null],
];

describe("describeCronSchedule", () => {
    test.each(Cases)("%s", (schedule, words) => {
        expect(describeCronSchedule({ schedule })).toBe(words);
    });

    test.each(["", "hello", "0 9 * *", "60 9 * * *", "0 9 ? * *", "0 9 * * FRI-MON", "0 9 0 * *", "*/0 * * * *", "0 24 * * *"])(
        "says nothing of %p",
        (schedule) => {
            expect(describeCronSchedule({ schedule })).toBeNull();
        },
    );
});
