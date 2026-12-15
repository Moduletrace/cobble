import { Database } from "bun:sqlite";
import { beforeAll, describe, expect, test } from "bun:test";
import botExtensionsSql from "./bot-extensions-sql";

const db = new Database(":memory:");

beforeAll(() => {
    db.run(`CREATE TABLE custom_tools (id INTEGER PRIMARY KEY, all_bots INTEGER, enabled INTEGER, created_at INTEGER)`);
    db.run(`CREATE TABLE bot_custom_tools (bot_id INTEGER, custom_tool_id INTEGER, created_at INTEGER)`);
    db.run(`CREATE TABLE workspace_custom_tools (workspace_id INTEGER, custom_tool_id INTEGER, created_at INTEGER)`);
    db.run(`CREATE TABLE skills (id INTEGER PRIMARY KEY, all_bots INTEGER, enabled INTEGER, created_at INTEGER)`);
    db.run(`CREATE TABLE bot_skills (bot_id INTEGER, skill_id INTEGER, created_at INTEGER)`);
    db.run(`CREATE TABLE workspace_skills (workspace_id INTEGER, skill_id INTEGER, created_at INTEGER)`);
    /**
     * 1: every bot (given to 5 and 6). 2: bot 5. 3: workspace 9. 4: off,
     * given to 5. 5: nobody. 6: every bot, but 6 dropped it.
     */
    db.run(`INSERT INTO custom_tools VALUES (1, 1, 1, 100), (2, 0, 1, 100), (3, 0, 1, 100), (4, 1, 0, 100), (5, 0, 1, 100), (6, 1, 1, 100)`);
    db.run(`INSERT INTO bot_custom_tools VALUES (5, 1, 200), (6, 1, 300), (5, 2, NULL), (5, 4, 200), (5, 6, 200)`);
    db.run(`INSERT INTO workspace_custom_tools VALUES (9, 3, 400)`);
    /**
     * The same shape, so skills reach a bot the same way.
     */
    db.run(`INSERT INTO skills VALUES (1, 1, 1, 100), (2, 0, 1, 100), (3, 0, 1, 100), (4, 1, 0, 100), (5, 0, 1, 100), (6, 1, 1, 100)`);
    db.run(`INSERT INTO bot_skills VALUES (5, 1, 200), (6, 1, 300), (5, 2, NULL), (5, 4, 200), (5, 6, 200)`);
    db.run(`INSERT INTO workspace_skills VALUES (9, 3, 400)`);
});

function ids(params: Parameters<typeof botExtensionsSql>[0]) {
    const { sql, values } = botExtensionsSql(params);
    return db
        .query(sql)
        .all(...values)
        .map((row) => (row as { id: number }).id);
}

describe("botExtensionsSql", () => {
    test("a bot gets what it's given, never disabled ones, nor an every-bot one it dropped", () => {
        expect(ids({ kind: "tool", bot_id: 5 })).toEqual([1, 2, 6]);
        expect(ids({ kind: "tool", bot_id: 6 })).toEqual([1]);
        expect(ids({ kind: "tool", bot_id: 7 })).toEqual([]);
    });

    test("in a workspace, the workspace's too", () => {
        expect(ids({ kind: "tool", bot_id: 6, workspace_id: 9 })).toEqual([1, 3]);
        expect(ids({ kind: "tool", bot_id: 5, workspace_id: 9 })).toEqual([1, 2, 3, 6]);
        expect(ids({ kind: "tool", bot_id: 5, workspace_id: 8 })).toEqual([1, 2, 6]);
    });

    test("skills reach a bot the same way", () => {
        expect(ids({ kind: "skill", bot_id: 5 })).toEqual([1, 2, 6]);
        expect(ids({ kind: "skill", bot_id: 6 })).toEqual([1]);
        expect(ids({ kind: "skill", bot_id: 7 })).toEqual([]);
        expect(ids({ kind: "skill", bot_id: 6, workspace_id: 9 })).toEqual([1, 3]);
    });

    test("added_at is when it reached this bot, not when it was made", () => {
        const { sql, values } = botExtensionsSql({ kind: "skill", bot_id: 5, workspace_id: 9 });
        const rows = db.query(sql).all(...values) as { id: number; added_at: number }[];
        const added = Object.fromEntries(rows.map((row) => [row.id, row.added_at]));

        // given to bot 5 later, given to 6 later still, never linked, through the workspace
        expect(added).toEqual({ 1: 200, 2: 100, 3: 400, 6: 200 });
        expect(db.query(botExtensionsSql({ kind: "skill", bot_id: 6 }).sql).all(...botExtensionsSql({ kind: "skill", bot_id: 6 }).values)).toEqual([
            expect.objectContaining({ id: 1, added_at: 300 }),
        ]);
    });
});
