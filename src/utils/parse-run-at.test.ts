import { describe, expect, test } from "bun:test";
import parseRunAt from "./parse-run-at";

describe("parseRunAt", () => {
    test("reads a time with its offset", () => {
        expect(parseRunAt({ run_at: "2026-10-21T14:30:00+02:00" })).toBe(Date.UTC(2026, 9, 21, 12, 30));
    });

    test("reads a time without an offset as UTC", () => {
        expect(parseRunAt({ run_at: "2026-10-21T14:30" })).toBe(Date.UTC(2026, 9, 21, 14, 30));
    });

    test("refuses text that isn't a date", () => {
        expect(() => parseRunAt({ run_at: "tomorrow" })).toThrow("isn't a date");
    });
});
