import { describe, expect, test } from "bun:test";
import phoneScreenSize from "./phone-screen-size";

describe("phoneScreenSize", () => {
    test("is as narrow as Chrome goes, in the shape of the view", () => {
        expect(phoneScreenSize({ width: 400, height: 800, scale: 1.25 })).toEqual({ width: 625, height: 1250 });
        expect(phoneScreenSize({ width: 400, height: 600, scale: 1 })).toEqual({ width: 500, height: 750 });
    });

    test("keeps an extreme shape usable", () => {
        expect(phoneScreenSize({ width: 400, height: 100, scale: 1 })).toEqual({ width: 500, height: 500 });
        expect(phoneScreenSize({ width: 100, height: 4000, scale: 1 })).toEqual({ width: 500, height: 1200 });
    });

    test("refuses what isn't a size", () => {
        for (const width of [0, -1, NaN, Infinity]) {
            expect(phoneScreenSize({ width, height: 800, scale: 1 })).toBeNull();
        }
    });
});
