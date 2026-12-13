import { expect, test } from "bun:test";
import readClosingFailure from "./read-closing-failure";

test("a recorded failure is read back", () => {
    expect(readClosingFailure({ value: { note: "n", reason: "r", attempt: 2 } })).toEqual({ note: "n", reason: "r", attempt: 2 });
});

test("nothing, or a failure with no note, is null", () => {
    expect(readClosingFailure({ value: undefined })).toBeNull();
    expect(readClosingFailure({ value: "text" })).toBeNull();
    expect(readClosingFailure({ value: { reason: "r" } })).toBeNull();
});
