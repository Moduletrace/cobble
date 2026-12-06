import { describe, expect, test } from "bun:test";
import checkRoutineRunAt from "./check-routine-run-at";

describe("checkRoutineRunAt", () => {
    const now = Date.UTC(2026, 11, 6, 12);

    test("takes a time in the future", () => {
        expect(checkRoutineRunAt({ run_at: now + 60_000, now })).toBe(now + 60_000);
    });

    test("refuses a time that has passed", () => {
        expect(() => checkRoutineRunAt({ run_at: now - 1, now })).toThrow("already passed");
    });

    test("refuses no time at all", () => {
        expect(() => checkRoutineRunAt({ run_at: NaN, now })).toThrow("Pick a date");
    });
});
