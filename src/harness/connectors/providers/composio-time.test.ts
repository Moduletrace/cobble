import { describe, expect, test } from "bun:test";
import composioTime from "./composio-time";

/**
 * A session's expiry stored as Composio's raw ISO string read as NaN, so no
 * cached session was ever reused and every run opened a new one.
 */
describe("composioTime", () => {
    test("reads an ISO string as unix ms", () => {
        expect(composioTime({ value: "2027-01-01T00:00:00Z" })).toBe(Date.parse("2027-01-01T00:00:00Z"));
    });

    test("takes unix ms as it is and unix seconds as ms", () => {
        expect(composioTime({ value: 1_800_000_000_000 })).toBe(1_800_000_000_000);
        expect(composioTime({ value: 1_800_000_000 })).toBe(1_800_000_000_000);
    });

    test("leaves out what it can't read", () => {
        expect(composioTime({ value: undefined })).toBeUndefined();
        expect(composioTime({ value: "" })).toBeUndefined();
        expect(composioTime({ value: "soon" })).toBeUndefined();
    });
});
