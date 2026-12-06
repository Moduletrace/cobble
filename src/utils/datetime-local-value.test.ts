import { describe, expect, test } from "bun:test";
import datetimeLocalValue from "./datetime-local-value";

describe("datetimeLocalValue", () => {
    test("reads back to the same minute as a local time", () => {
        const at = new Date(2026, 11, 7, 14, 30).getTime();

        expect(datetimeLocalValue({ at })).toBe("2026-12-07T14:30");
        expect(new Date(datetimeLocalValue({ at })).getTime()).toBe(at);
    });
});
