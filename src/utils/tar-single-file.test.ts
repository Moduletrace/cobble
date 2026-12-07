import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import tarSingleFile from "./tar-single-file";

describe("tarSingleFile", () => {
    test("writes an archive tar itself reads back", () => {
        const dir = mkdtempSync(path.join(tmpdir(), "tar-single-"));
        const content = "FROM alpine:3\nRUN echo hi > /hi\n".repeat(40);

        try {
            writeFileSync(path.join(dir, "context.tar"), tarSingleFile({ name: "Dockerfile", content }));

            const listed = spawnSync("tar", ["-tf", "context.tar"], { cwd: dir, encoding: "utf8" });

            expect(listed.status).toBe(0);
            expect(listed.stdout.trim()).toBe("Dockerfile");

            const extracted = spawnSync("tar", ["-xf", "context.tar"], { cwd: dir, encoding: "utf8" });

            expect(extracted.status).toBe(0);
            expect(readFileSync(path.join(dir, "Dockerfile"), "utf8")).toBe(content);
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });

    test("is whole blocks with two empty ones at the end", () => {
        const archive = tarSingleFile({ name: "Dockerfile", content: "FROM scratch\n" });

        expect(archive.length % 512).toBe(0);
        expect(archive.length).toBe(512 * 4);
    });
});
