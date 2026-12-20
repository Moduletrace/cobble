import { describe, expect, test } from "bun:test";
import resolveS3Key from "./resolve-s3-key";

const own = { area: "own" as const, bot_id: 7, workspace_id: 3 };

describe("resolveS3Key", () => {
    test("puts a bot's paths in its own folder", () => {
        expect(resolveS3Key({ ...own, path: "reports/q3.md" })).toBe("bots/7/reports/q3.md");
        expect(resolveS3Key({ ...own })).toBe("bots/7/");
    });

    test("puts workspace paths in the workspace's folder", () => {
        expect(resolveS3Key({ ...own, area: "workspace", path: "a.txt" })).toBe("workspaces/3/a.txt");
        expect(() => resolveS3Key({ area: "workspace", bot_id: 7, path: "a" })).toThrow();
    });

    test("refuses ways out of the area", () => {
        for (const path of ["../8/x", "a/../../8/x", "/bots/8/x", "a//b", "a\\b", "./x", "a/\u0000b"]) {
            expect(() => resolveS3Key({ ...own, path })).toThrow();
        }
    });

    test("the whole bucket is the coordinator's, and never the backups", () => {
        expect(() => resolveS3Key({ ...own, area: "bucket", path: "x" })).toThrow();
        expect(resolveS3Key({ ...own, area: "bucket", path: "bots/2/x", whole_bucket: true })).toBe("bots/2/x");
        expect(() => resolveS3Key({ ...own, area: "bucket", path: "backups/data/x", whole_bucket: true })).toThrow();
        expect(() => resolveS3Key({ ...own, area: "bucket", path: "backups", whole_bucket: true })).toThrow();
        expect(resolveS3Key({ ...own, area: "bucket", whole_bucket: true })).toBe("");
    });

    test("a name that only starts like the backups folder is fine", () => {
        expect(resolveS3Key({ ...own, area: "bucket", path: "backups-old/x", whole_bucket: true })).toBe("backups-old/x");
    });
});
