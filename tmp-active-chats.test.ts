import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import activeChatsSql from "./src/functions/backend/db/bots-queue/active-chats-sql";

const db = new Database(":memory:");

db.run(`CREATE TABLE bot_sessions (id INTEGER PRIMARY KEY, bot_id INTEGER, user_id INTEGER, workspace_id INTEGER, title TEXT, status TEXT, routine_id INTEGER, hook_id INTEGER, task_id INTEGER, ask_id INTEGER)`);
db.run(`CREATE TABLE bots_queue (id INTEGER PRIMARY KEY, bot_id INTEGER, session_id INTEGER, kind TEXT, status TEXT, title TEXT)`);
db.run(`CREATE TABLE bots_queue_updates (id INTEGER PRIMARY KEY, bots_queue_id INTEGER, text TEXT)`);
db.run(`CREATE TABLE workspaces (id INTEGER PRIMARY KEY, name TEXT, image_media_id INTEGER)`);
db.run(`CREATE TABLE workspace_users (workspace_id INTEGER, user_id INTEGER)`);
db.run(`CREATE TABLE bot_hooks (id INTEGER PRIMARY KEY, silent INTEGER)`);

db.run(`INSERT INTO bot_sessions VALUES
    (1, 10, 5, NULL, 'Old work', 'closed', NULL, NULL, NULL, NULL),
    (2, 10, 5, NULL, 'New session', 'active', NULL, NULL, NULL, NULL)`);
db.run(`INSERT INTO bots_queue VALUES (1, 10, 1, 'reply', 'processing', NULL)`);

describe("started a new session while working", () => {
    test("lists the closed working session", () => {
        const { sql, values } = activeChatsSql({ bot_id: 10, user_id: 5, role: "member", exclude_session_id: 2 });
        console.log(sql);
        console.log(values);
        expect(db.query(sql).all(...values)).toEqual([expect.objectContaining({ session_id: 1 })]);
    });
});
