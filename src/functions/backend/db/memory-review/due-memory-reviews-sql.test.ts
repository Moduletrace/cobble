import { Database } from "bun:sqlite";
import { beforeEach, expect, test } from "bun:test";
import { MemoryReviewData } from "@/src/data/memory-review-data";
import dueMemoryReviewsSql from "./due-memory-reviews-sql";

const now = 10 * MemoryReviewData.MaxAgeMs;
const quiet = now - MemoryReviewData.QuietMs - 1000;
let db: Database;

beforeEach(() => {
    db = new Database(":memory:");
    db.run(`CREATE TABLE bot_sessions (id INTEGER PRIMARY KEY, user_id INTEGER, bot_id INTEGER, workspace_id INTEGER,
        hook_id INTEGER, routine_id INTEGER, ask_id INTEGER, memory_reviewed_message_id INTEGER)`);
    db.run(`CREATE TABLE bot_messages (id INTEGER PRIMARY KEY, session_id INTEGER, author TEXT, created_at INTEGER, plan_mode INTEGER,
        from_ask_id INTEGER, from_install_request_id INTEGER, from_coordinator_request_id INTEGER, from_process_id INTEGER)`);
    db.run(`CREATE TABLE bots_queue (id INTEGER PRIMARY KEY, session_id INTEGER, bot_id INTEGER, status TEXT)`);
    db.run(`INSERT INTO bot_sessions (id, user_id, bot_id) VALUES (1, 7, 3)`);
    db.run(`INSERT INTO bot_messages (id, session_id, author, created_at) VALUES (10, 1, 'user', ?), (11, 1, 'bot', ?)`, [quiet - 1, quiet]);
});

function due() {
    const { sql, values } = dueMemoryReviewsSql({ now, limit: 10 });

    return db.query<{ id: number }, number[]>(sql).all(...values).map((row) => row.id);
}

test("a quiet conversation the bot answered is due, until it was reviewed", () => {
    expect(due()).toEqual([1]);
    db.run(`UPDATE bot_sessions SET memory_reviewed_message_id = 11`);
    expect(due()).toEqual([]);
    db.run(`INSERT INTO bot_messages (id, session_id, author, created_at) VALUES (12, 1, 'user', ?)`, [quiet]);
    expect(due()).toEqual([]);
    db.run(`INSERT INTO bot_messages (id, session_id, author, created_at) VALUES (13, 1, 'bot', ?)`, [quiet]);
    expect(due()).toEqual([1]);
});

test.each([
    ["still going", `UPDATE bot_messages SET created_at = ${now - 1000} WHERE id = 11`],
    ["too old", `UPDATE bot_messages SET created_at = 1`],
    ["asked in Plan mode", `UPDATE bot_messages SET plan_mode = 1 WHERE id = 10`],
    ["another bot's request", `UPDATE bot_messages SET from_ask_id = 4 WHERE id = 10`],
    ["a hook's thread", `UPDATE bot_sessions SET hook_id = 2`],
    ["a routine's thread", `UPDATE bot_sessions SET routine_id = 2`],
])("not due: %s", (_, change) => {
    db.run(change);
    expect(due()).toEqual([]);
});

test("waits while that bot works for that user anywhere, not for another user", () => {
    db.run(`INSERT INTO bot_sessions (id, user_id, bot_id) VALUES (2, 7, 3), (3, 8, 3)`);
    db.run(`INSERT INTO bots_queue VALUES (1, 3, 3, 'processing'), (2, 2, 3, 'completed')`);
    expect(due()).toEqual([1]);
    db.run(`UPDATE bots_queue SET status = 'pending' WHERE id = 2`);
    expect(due()).toEqual([]);
});
