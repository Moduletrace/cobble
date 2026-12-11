import { beforeEach, describe, expect, test } from "bun:test";
import { AppData } from "@/src/data/app-data";
import videoRefusals, { createVideoRefusals } from "./video-refusals";

describe("video refusals", () => {
    beforeEach(() => {
        videoRefusals.clear();
    });

    test("a refused candidate is remembered, and forgotten once the window is over", () => {
        const refusals = createVideoRefusals();

        expect(refusals.get({ key: "1:model" })).toBe(false);

        refusals.set({ key: "1:model", now: 1000 });

        expect(refusals.get({ key: "1:model", now: 1000 })).toBe(true);
        expect(refusals.get({ key: "1:model", now: 1000 + AppData.HarnessVideoRefusalMs - 1 })).toBe(true);
        expect(refusals.get({ key: "1:model", now: 1000 + AppData.HarnessVideoRefusalMs })).toBe(false);
    });

    test("one candidate's refusal says nothing about another's", () => {
        const refusals = createVideoRefusals();

        refusals.set({ key: "1:model" });

        expect(refusals.get({ key: "2:model" })).toBe(false);
    });

    test("lives on the shared global slot across module copies", async () => {
        const holder = globalThis as Record<symbol, unknown>;

        expect(holder[Symbol.for("cobble.harnessVideoRefusals")]).toBe(videoRefusals);

        const specifier = "./video-refusals.ts?bundle=2";
        const other = (await import(specifier)).default;

        expect(other).toBe(videoRefusals);

        videoRefusals.set({ key: "9:test-model" });
        expect(other.get({ key: "9:test-model" })).toBe(true);

        other.clear();
        expect(videoRefusals.get({ key: "9:test-model" })).toBe(false);
    });
});
