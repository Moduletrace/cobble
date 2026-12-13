import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import recordClosingRetrySql from "./record-closing-retry-sql";

function setup() {
    const db = new Database(":memory:");

    db.run(`CREATE TABLE bots_queue (id INTEGER PRIMARY KEY, status TEXT, params TEXT, available_at INTEGER)`);
    db.run(`INSERT INTO bots_queue VALUES
        (1, 'pending', '{"plan_mode":true}', 999999),
        (2, 'pending', NULL, 999999),
        (3, 'failed', NULL, 999999)`);

    return db;
}

function apply({ db, job_id }: { db: Database; job_id: number }) {
    const { sql, values } = recordClosingRetrySql({
        job_id,
        failure: { note: "That message was not sent", reason: "The reply ended as a draft", attempt: 1 },
        available_at: 500,
    });

    db.query(sql).run(...values);

    return db.query(`SELECT params, available_at FROM bots_queue WHERE id = ?`).get(job_id) as {
        params: string | null;
        available_at: number;
    };
}

test("the failure is merged into the job's params and the retry brought forward", () => {
    const row = apply({ db: setup(), job_id: 1 });

    expect(JSON.parse(row.params!)).toEqual({
        plan_mode: true,
        closing_failure: { note: "That message was not sent", reason: "The reply ended as a draft", attempt: 1 },
    });
    expect(row.available_at).toBe(500);
});

test("a job with no params gets an object holding the failure", () => {
    const row = apply({ db: setup(), job_id: 2 });

    expect(JSON.parse(row.params!).closing_failure.attempt).toBe(1);
});

test("a job that is no longer pending is left alone", () => {
    const row = apply({ db: setup(), job_id: 3 });

    expect(row.params).toBeNull();
    expect(row.available_at).toBe(999999);
});
