import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import closeOrphanBotTasksSql from "./close-orphan-bot-tasks-sql";

/**
 * Only an active row whose job is gone or closed is closed. Run against
 * real SQLite.
 */
test("closes active rows with no open job", () => {
    const db = new Database(":memory:");

    db.run(`CREATE TABLE bot_tasks (id INTEGER PRIMARY KEY, status TEXT, updated_at INTEGER)`);
    db.run(`CREATE TABLE bots_queue (id INTEGER PRIMARY KEY, task_id INTEGER, status TEXT)`);
    db.run(`INSERT INTO bot_tasks VALUES (1, 'active', 10), (2, 'active', 10), (3, 'active', 10),
        (4, 'active', 10), (5, 'done', 10), (6, 'active', 500)`);
    db.run(`INSERT INTO bots_queue (task_id, status) VALUES (2, 'failed'), (3, 'pending'), (4, 'processing')`);

    const { sql, values } = closeOrphanBotTasksSql({ before: 100 });

    db.query(sql).run(...values);

    const rows = db.query(`SELECT id, status FROM bot_tasks ORDER BY id`).all();

    expect(rows).toEqual([
        { id: 1, status: "done" },
        { id: 2, status: "done" },
        { id: 3, status: "active" },
        { id: 4, status: "active" },
        { id: 5, status: "done" },
        { id: 6, status: "active" },
    ]);
});
