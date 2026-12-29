import { describe, expect, test } from "bun:test";
import routineTiming from "./routine-timing";

describe("routineTiming", () => {
    test("a repeating routine reads in words, with its expression", () => {
        expect(routineTiming({ cron_job: { schedule: "0 9 * * *" } })).toBe("Every day at 09:00 UTC (0 9 * * *)");
        expect(routineTiming({ cron_job: { schedule: "*/25 * * * *" } })).toBe("*/25 * * * * UTC");
    });

    test("a one-off shows its time in UTC", () => {
        expect(routineTiming({ cron_job: { schedule: "", run_at: Date.UTC(2026, 11, 7, 14, 30) } })).toBe(
            "once at 2026-12-07 14:30 UTC",
        );
    });
});
