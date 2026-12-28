import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { BotProcessData } from "@/src/data/bot-process-data";
import runningProcessSql from "./running-process-sql";

const db = new Database(":memory:");
const now = 10_000_000;

db.run(`CREATE TABLE bot_processes (id INTEGER PRIMARY KEY, bot_id INTEGER, session_id INTEGER, status TEXT, reported_at INTEGER, finished_at INTEGER)`);
db.run(`INSERT INTO bot_processes VALUES
    (1, 4, 10, 'running', NULL, NULL),
    (2, 4, 11, 'completed', NULL, ${now - 1000}),
    (3, 4, 12, 'completed', ${now}, ${now - 1000}),
    (4, 4, 13, 'failed', NULL, ${now - BotProcessData.ReportRetryMs - 1})`);

function open(session_id: number, bot_id = 4) {
    const { sql, values } = runningProcessSql({ bot_id, session_id, now });

    return Boolean(db.query(sql).get(...(values as number[])));
}

describe("runningProcessSql", () => {
    test("a running process, or one about to be reported, is still to come", () => {
        expect(open(10)).toBe(true);
        expect(open(11)).toBe(true);
    });

    test("a reported one, one whose report never got through, and another bot's are not", () => {
        expect(open(12)).toBe(false);
        expect(open(13)).toBe(false);
        expect(open(10, 5)).toBe(false);
    });
});
