import { Database } from "bun:sqlite";
import { beforeEach, describe, expect, test } from "bun:test";
import openBotTaskSql from "./open-bot-task-sql";

const db = new Database(":memory:");

beforeEach(() => {
    db.run(`CREATE TABLE IF NOT EXISTS bots_queue (
        id INTEGER PRIMARY KEY,
        status TEXT,
        kind TEXT,
        bot_id INTEGER,
        session_id INTEGER,
        computer_id INTEGER,
        title TEXT
    )`);
    db.run(`DELETE FROM bots_queue`);
});

function insert(row: { id: number; status: string; title?: string; computer_id?: number }) {
    db.run(
        `INSERT INTO bots_queue (id, status, kind, bot_id, session_id, computer_id, title) VALUES (?, ?, 'task', 3, 95, ?, ?)`,
        [row.id, row.status, row.computer_id ?? 1, row.title ?? "Fix baseline"],
    );
}

function found(params: Partial<Parameters<typeof openBotTaskSql>[0]>) {
    const query = openBotTaskSql({ bot_id: 3, session_id: 95, ...params });

    return (db.query(query.sql).all(...query.values) as { id: number }[]).map((row) => row.id);
}

describe("openBotTaskSql", () => {
    test("finds the open run on the computer", () => {
        insert({ id: 680, status: "processing" });

        expect(found({ computer_id: 1 })).toEqual([680]);
    });

    test("a task run handing work on is not its own obstacle (jobs 680, 700)", () => {
        insert({ id: 680, status: "processing" });

        expect(found({ computer_id: 1, exclude_job_id: 680 })).toEqual([]);
        expect(found({ title: "Fix baseline", exclude_job_id: 680 })).toEqual([]);
    });

    test("another open run still counts when the asking run is left out", () => {
        insert({ id: 679, status: "pending" });
        insert({ id: 680, status: "processing" });

        expect(found({ computer_id: 1, exclude_job_id: 680 })).toEqual([679]);
    });

    test("finished runs and other computers never count", () => {
        insert({ id: 1, status: "completed" });
        insert({ id: 2, status: "processing", computer_id: 2 });

        expect(found({ computer_id: 1 })).toEqual([]);
    });
});
