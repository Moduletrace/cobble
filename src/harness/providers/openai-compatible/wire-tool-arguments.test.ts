import { describe, expect, test } from "bun:test";
import wireToolArguments from "./wire-tool-arguments";

describe("wireToolArguments", () => {
    test("keeps a JSON object as written", () => {
        expect(wireToolArguments({ text: '{"a": 1}' })).toBe('{"a": 1}');
    });

    test("sends an empty object for empty arguments", () => {
        expect(wireToolArguments({ text: "  " })).toBe("{}");
    });

    test("wraps arguments cut mid-object", () => {
        const text = '{"title": "GSAP showcase",';
        const wired = wireToolArguments({ text });

        expect(JSON.parse(wired)).toEqual({ invalid_arguments: text });
    });

    test("wraps JSON that isn't an object", () => {
        expect(JSON.parse(wireToolArguments({ text: "[1,2]" }))).toEqual({ invalid_arguments: "[1,2]" });
    });
});
