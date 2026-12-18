import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { verifySnapshot } from "./verify-snapshot";

test("rejects a corrupt snapshot or a database without the application schema", async () => {
    const dir = mkdtempSync(join(tmpdir(), "snapshot-"));
    try {
        const path = join(dir, "snapshot");
        const db = new Database(path);
        db.run("CREATE TABLE example(id INTEGER)");
        expect(() => verifySnapshot({ path })).toThrow();
        db.run("CREATE TABLE users(id INTEGER)");
        db.close();
        expect(() => verifySnapshot({ path })).not.toThrow();
        await Bun.write(path, "Invalid database");
        expect(() => verifySnapshot({ path })).toThrow();
    } finally {
        rmSync(dir, { recursive: true });
    }
});
