import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, truncateSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import grabStorageFile from "./grab-storage-file";

test("Files opens a 500 MB file and refuses one byte more", () => {
    const root = mkdtempSync(path.join(tmpdir(), "storage-limit-"));
    const resolved = { root, label: "Bot", spec: { volume: "bots" as const, owner_id: 1 }, computer: null };
    const file = path.join(root, "report.bin");
    const size = 500 * 1024 * 1024;
    try {
        writeFileSync(file, "");
        truncateSync(file, size);
        expect(grabStorageFile({ resolved, path: "report.bin" })?.size).toBe(size);
        truncateSync(file, size + 1);
        expect(grabStorageFile({ resolved, path: "report.bin" })).toBeNull();
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});
