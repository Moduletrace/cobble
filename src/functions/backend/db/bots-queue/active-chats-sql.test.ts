import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import activeChatsSql from "./active-chats-sql";

/**
 * The user's other conversations with the bot that have a run open, run
 * against real SQLite.
 */
const db = new Database(":memory:");

db.run(`CREATE TABLE bot_sessions (id INTEGER PRIMARY KEY, bot_id INTEGER, user_id INTEGER, workspace_id INTEGER, title TEXT, status TEXT, routine_id INTEGER, hook_id INTEGER, task_id INTEGER, ask_id INTEGER)`);
db.run(`CREATE TABLE bots_queue (id INTEGER PRIMARY KEY, bot_id INTEGER, session_id INTEGER, kind TEXT, status TEXT, title TEXT)`);
db.run(`CREATE TABLE bots_queue_updates (id INTEGER PRIMARY KEY, bots_queue_id INTEGER, text TEXT)`);
db.run(`CREATE TABLE workspaces (id INTEGER PRIMARY KEY, name TEXT, image_media_id INTEGER)`);
db.run(`CREATE TABLE workspace_users (workspace_id INTEGER, user_id INTEGER)`);
db.run(`CREATE TABLE bot_hooks (id INTEGER PRIMARY KEY, silent INTEGER)`);

db.run(`INSERT INTO workspaces VALUES (1, 'Moduletrace', NULL), (2, 'Elsewhere', 7)`);
db.run(`INSERT INTO workspace_users VALUES (1, 5)`);
db.run(`INSERT INTO bot_hooks VALUES (1, 1), (2, 0)`);
db.run(`INSERT INTO bot_sessions VALUES
    (1, 10, 5, NULL, 'Own chat', 'active', NULL, NULL, NULL, NULL),
    (2, 10, 5, 1, 'Site work', 'active', NULL, NULL, NULL, NULL),
    (3, 10, 5, 2, 'Not theirs', 'active', NULL, NULL, NULL, NULL),
    (4, 10, 6, NULL, 'Another user', 'active', NULL, NULL, NULL, NULL),
    (5, 10, 5, NULL, 'Silent hook', 'closed', NULL, 1, NULL, NULL),
    (6, 10, 5, NULL, 'Loud hook', 'closed', NULL, 2, NULL, NULL),
    (7, 10, 5, NULL, 'Review', 'ask', NULL, NULL, NULL, 3),
    (8, 10, 5, 1, 'Finished', 'closed', NULL, NULL, NULL, NULL),
    (9, 11, 5, NULL, 'Another bot', 'active', NULL, NULL, NULL, NULL)`);
db.run(`INSERT INTO bots_queue VALUES
    (1, 10, 1, 'reply', 'processing', NULL),
    (2, 10, 2, 'task', 'processing', 'Audit'),
    (3, 10, 2, 'task', 'pending', 'Queued after'),
    (4, 10, 3, 'task', 'processing', 'Hidden workspace'),
    (5, 10, 4, 'reply', 'processing', NULL),
    (6, 10, 5, 'task', 'processing', 'Silent'),
    (7, 10, 6, 'task', 'pending', 'Loud'),
    (8, 10, 7, 'reply', 'processing', NULL),
    (9, 10, 8, 'task', 'completed', 'Done'),
    (10, 11, 9, 'reply', 'processing', NULL)`);
db.run(`INSERT INTO bots_queue_updates VALUES (1, 2, 'Reading the site'), (2, 2, 'Writing the report'), (3, 3, 'Never shown')`);

function chats({ role = "member", exclude_session_id }: { role?: "member" | "admin"; exclude_session_id?: number }) {
    const { sql, values } = activeChatsSql({ bot_id: 10, user_id: 5, role, exclude_session_id });

    return db.query(sql).all(...values) as { session_id: number; job_id: number; step: string | null; workspace_name: string | null }[];
}

describe("activeChatsSql", () => {
    test("lists the user's other followed sessions with an open run, newest first", () => {
        expect(chats({ exclude_session_id: 1 }).map((chat) => chat.session_id)).toEqual([6, 2]);
    });

    test("takes the processing run and its latest step", () => {
        const site = chats({ exclude_session_id: 1 }).find((chat) => chat.session_id == 2);

        expect(site).toMatchObject({ job_id: 2, step: "Writing the report", workspace_name: "Moduletrace" });
    });

    test("never lists the session on screen", () => {
        expect(chats({ exclude_session_id: 2 }).map((chat) => chat.session_id)).toEqual([6, 1]);
    });

    test("lists every workspace for an admin", () => {
        expect(chats({ role: "admin", exclude_session_id: 1 }).map((chat) => chat.session_id)).toEqual([6, 3, 2]);
    });
});
