import { Database } from "bun:sqlite";

export function verifySnapshot({ path }: { path: string }) {
    const db = new Database(path, { readonly: true });
    try {
        if (db.query("PRAGMA quick_check").values()[0]?.[0] !== "ok" ||
            !db.query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='users'").get()) {
            throw new Error("Database snapshot failed verification.");
        }
    } finally {
        db.close();
    }
}
