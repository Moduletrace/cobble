import { Database } from "bun:sqlite";
import { beforeAll, describe, expect, test } from "bun:test";
import botTaskScopesSql from "./bot-task-scopes-sql";
import taskScopesSql from "./task-scopes-sql";
import type { SqlCondition } from "./types";

const db = new Database(":memory:");

beforeAll(() => {
    db.run(`CREATE TABLE bots (id INTEGER PRIMARY KEY, kind TEXT)`);
    db.run(`CREATE TABLE workspaces (id INTEGER PRIMARY KEY, archived INTEGER DEFAULT 0)`);
    db.run(`CREATE TABLE bot_users (bot_id INTEGER, user_id INTEGER)`);
    db.run(`CREATE TABLE workspace_users (workspace_id INTEGER, user_id INTEGER, bots_limited INTEGER DEFAULT 0)`);
    db.run(`CREATE TABLE workspace_user_bots (workspace_id INTEGER, user_id INTEGER, bot_id INTEGER)`);
    db.run(`CREATE TABLE workspace_bots (workspace_id INTEGER, bot_id INTEGER)`);
    db.run(`INSERT INTO bots VALUES (1, 'coordinator'), (2, 'worker'), (3, 'worker')`);
    db.run(`INSERT INTO workspaces VALUES (10, 0), (11, 0)`);
    db.run(`INSERT INTO bot_users VALUES (2, 7), (1, 7), (3, 9)`);
    db.run(`INSERT INTO workspace_users (workspace_id, user_id) VALUES (11, 7)`);
    db.run(`INSERT INTO workspace_bots VALUES (11, 3), (10, 3)`);

    db.run(`CREATE TABLE tasks (id INTEGER PRIMARY KEY, bot_id INTEGER, workspace_id INTEGER, created_by_bot_id INTEGER)`);
    db.run(`INSERT INTO tasks VALUES
        (100, 1, NULL, NULL), (101, 2, NULL, NULL), (102, 3, NULL, NULL),
        (110, 3, 10, NULL), (111, 1, 11, NULL),
        (112, 3, 11, NULL), (113, 2, 11, NULL)`);
});

function ids({ condition }: { condition: SqlCondition }) {
    return db
        .query(`SELECT t.id FROM tasks t WHERE ${condition.sql} ORDER BY t.id`)
        .all(...condition.values)
        .map((row) => (row as { id: number }).id);
}

describe("taskScopesSql", () => {
    test("the super admin sees every task, the coordinator's and every workspace's", () => {
        expect(ids({ condition: taskScopesSql({ role: "super_admin", user_id: 1 }) })).toEqual([
            100, 101, 102, 110, 111, 112, 113,
        ]);
    });

    test("an admin sees every worker's own tasks and every workspace's, never the coordinator's", () => {
        expect(ids({ condition: taskScopesSql({ role: "admin", user_id: 5 }) })).toEqual([101, 102, 110, 111, 112, 113]);
    });

    test("a member sees only their assigned bots' own tasks and every task of their workspaces", () => {
        expect(ids({ condition: taskScopesSql({ role: "member", user_id: 7 }) })).toEqual([101, 111, 112, 113]);
        expect(ids({ condition: taskScopesSql({ role: "member", user_id: 8 }) })).toEqual([]);
    });

    test("chatting with a bot doesn't show its tasks in a workspace the user isn't in", () => {
        expect(ids({ condition: taskScopesSql({ role: "member", user_id: 9 }) })).toEqual([102]);
    });

    test("a member limited to some bots in a workspace sees its workspace-wide tasks and their bots' there", () => {
        db.run(`INSERT INTO tasks VALUES (114, NULL, 11, NULL)`);
        db.run(`UPDATE workspace_users SET bots_limited = 1 WHERE workspace_id = 11 AND user_id = 7`);
        db.run(`INSERT INTO workspace_user_bots VALUES (11, 7, 3)`);

        expect(ids({ condition: taskScopesSql({ role: "member", user_id: 7 }) })).toEqual([101, 112, 114]);
        expect(ids({ condition: taskScopesSql({ role: "admin", user_id: 7 }) })).toContain(113);

        db.run(`DELETE FROM tasks WHERE id = 114`);
        db.run(`UPDATE workspace_users SET bots_limited = 0`);
        db.run(`DELETE FROM workspace_user_bots`);
    });
});

describe("botTaskScopesSql", () => {
    test("a worker reaches its own list and its tasks in its workspaces, never another bot's there", () => {
        expect(ids({ condition: botTaskScopesSql({ bot_id: 3, is_coordinator: false }) })).toEqual([102, 110, 112]);
    });

    test("another bot's task in a workspace stays that bot's", () => {
        db.run(`INSERT INTO workspace_bots VALUES (11, 2)`);
        expect(ids({ condition: botTaskScopesSql({ bot_id: 2, is_coordinator: false }) })).toEqual([101, 113]);
        db.run(`DELETE FROM workspace_bots WHERE bot_id = 2`);
    });

    test("a task given to a bot in a workspace it has left is out of its reach", () => {
        expect(ids({ condition: botTaskScopesSql({ bot_id: 2, is_coordinator: false }) })).toEqual([101]);
    });

    test("the coordinator reaches every task in the install", () => {
        expect(ids({ condition: botTaskScopesSql({ bot_id: 1, is_coordinator: true }) })).toEqual([
            100, 101, 102, 110, 111, 112, 113,
        ]);
    });
});

describe("botTaskScopesSql for a workspace admin", () => {
    test("it reaches every task in that workspace, whoever has it, and no member's own list", () => {
        db.run(`INSERT INTO workspace_bots VALUES (11, 4)`);
        expect(ids({ condition: botTaskScopesSql({ bot_id: 4, is_coordinator: false, admin_workspace_ids: [11] }) })).toEqual([
            111, 112, 113,
        ]);
        expect(ids({ condition: botTaskScopesSql({ bot_id: 4, is_coordinator: false }) })).toEqual([]);
        db.run(`DELETE FROM workspace_bots WHERE bot_id = 4`);
    });
});

describe("botTaskScopesSql in a workspace", () => {
    test("a worker's run there reaches that workspace's tasks and nothing else, not even its own list", () => {
        expect(ids({ condition: botTaskScopesSql({ bot_id: 3, is_coordinator: false, workspace_id: 10 }) })).toEqual([110]);
        expect(ids({ condition: botTaskScopesSql({ bot_id: 3, is_coordinator: false, workspace_id: 11 }) })).toEqual([112]);
    });

    test("the coordinator's run there reaches every task of that workspace alone", () => {
        expect(ids({ condition: botTaskScopesSql({ bot_id: 1, is_coordinator: true, workspace_id: 11 }) })).toEqual([
            111, 112, 113,
        ]);
        expect(ids({ condition: botTaskScopesSql({ bot_id: 1, is_coordinator: true, workspace_id: 10 }) })).toEqual([110]);
    });

    test("a workspace admin's run there reaches its whole workspace and no other", () => {
        db.run(`INSERT INTO workspace_bots VALUES (11, 4)`);
        expect(
            ids({ condition: botTaskScopesSql({ bot_id: 4, is_coordinator: false, admin_workspace_ids: [11], workspace_id: 11 }) }),
        ).toEqual([111, 112, 113]);
        expect(
            ids({ condition: botTaskScopesSql({ bot_id: 4, is_coordinator: false, admin_workspace_ids: [11], workspace_id: 10 }) }),
        ).toEqual([]);
        db.run(`DELETE FROM workspace_bots WHERE bot_id = 4`);
    });

    test("workspace_id given as a string still scopes", () => {
        expect(ids({ condition: botTaskScopesSql({ bot_id: 3, is_coordinator: false, workspace_id: "10" }) })).toEqual([110]);
    });
});

describe("workspace-wide tasks", () => {
    test("every bot working there reaches one, no bot elsewhere does, and users see it with the workspace", () => {
        db.run(`INSERT INTO tasks VALUES (114, NULL, 11, NULL)`);
        expect(ids({ condition: botTaskScopesSql({ bot_id: 3, is_coordinator: false }) })).toEqual([102, 110, 112, 114]);
        expect(ids({ condition: botTaskScopesSql({ bot_id: 2, is_coordinator: false }) })).toEqual([101]);
        expect(ids({ condition: botTaskScopesSql({ bot_id: 1, is_coordinator: true }) })).toContain(114);
        expect(ids({ condition: taskScopesSql({ role: "member", user_id: 7 }) })).toEqual([101, 111, 112, 113, 114]);
        expect(ids({ condition: taskScopesSql({ role: "member", user_id: 9 }) })).toEqual([102]);
        db.run(`DELETE FROM tasks WHERE id = 114`);
    });
});
