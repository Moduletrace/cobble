import { describe, expect, test } from "bun:test";
import routineTiming from "./routine-timing";

describe("routineTiming", () => {
    test("a repeating routine shows its expression", () => {
        expect(routineTiming({ cron_job: { schedule: "0 9 * * *" } })).toBe("0 9 * * * UTC");
    });

    test("a one-off shows its time in UTC", () => {
        expect(routineTiming({ cron_job: { schedule: "", run_at: Date.UTC(2026, 11, 7, 14, 30) } })).toBe(
            "once at 2026-12-07 14:30 UTC",
        );
    });
});
