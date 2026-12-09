import { describe, expect, test } from "bun:test";
import movedFallbackModel from "./moved-fallback-model";

describe("movedFallbackModel", () => {
    test("moves a backup up and down past its neighbour", () => {
        expect(movedFallbackModel({ ids: [3, 5, 7], index: 1, direction: -1 })).toEqual([5, 3, 7]);
        expect(movedFallbackModel({ ids: [3, 5, 7], index: 1, direction: 1 })).toEqual([3, 7, 5]);
    });

    test("stays put at either end of the list", () => {
        expect(movedFallbackModel({ ids: [3, 5], index: 0, direction: -1 })).toEqual([3, 5]);
        expect(movedFallbackModel({ ids: [3, 5], index: 1, direction: 1 })).toEqual([3, 5]);
        expect(movedFallbackModel({ ids: [3], index: 0, direction: 1 })).toEqual([3]);
    });

    test("leaves the list it was given alone", () => {
        const ids = [3, 5, 7];

        movedFallbackModel({ ids, index: 0, direction: 1 });

        expect(ids).toEqual([3, 5, 7]);
    });
});
