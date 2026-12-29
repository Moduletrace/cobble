import { expect, test } from "bun:test";
import routineState from "./routine-state";

test("a routine that is on has no label", () => {
    expect(routineState({ cron_job: { enabled: 1, run_count: 3 } as any })).toEqual({
        needs_time: false,
        label: undefined,
    });
});

test("a paused routine, and one that used its runs", () => {
    expect(routineState({ cron_job: { enabled: 0 } as any }).label).toBe("Paused");
    expect(routineState({ cron_job: { enabled: 0, max_runs: 2, run_count: 2 } as any }).label).toBe("Done");
});

test("a one-off needs a new time only once its run didn't succeed", () => {
    expect(routineState({ cron_job: { enabled: 0, run_at: 5 } as any }).label).toBe("Paused");
    expect(routineState({ cron_job: { enabled: 0, run_at: 5, run_count: 1 } as any })).toEqual({
        needs_time: true,
        label: "Needs a new time",
    });
    expect(routineState({ cron_job: { enabled: 0, run_at: 5, last_error: "Stopped" } as any }).needs_time).toBe(true);
});
