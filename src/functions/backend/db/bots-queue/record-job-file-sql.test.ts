import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import recordJobFileSql from "./record-job-file-sql";

function setup() {
    const db = new Database(":memory:");

    db.run(`CREATE TABLE bots_queue (id INTEGER PRIMARY KEY, params TEXT)`);
    db.run(`INSERT INTO bots_queue VALUES (1, '{"retry_of":7}'), (2, NULL)`);

    return db;
}

function record({ db, job_id, file_id }: { db: Database; job_id: number; file_id: number }) {
    const { sql, values } = recordJobFileSql({ job_id, file_id });

    db.query(sql).run(...values);

    const row = db.query(`SELECT params FROM bots_queue WHERE id = ?`).get(job_id) as { params: string };

    return JSON.parse(row.params);
}

test("files add up beside the job's other params", () => {
    const db = setup();

    record({ db, job_id: 1, file_id: 881 });

    expect(record({ db, job_id: 1, file_id: 882 })).toEqual({ retry_of: 7, made_file_ids: [881, 882] });
});

test("a file saved over again is kept once", () => {
    const db = setup();

    record({ db, job_id: 1, file_id: 881 });

    expect(record({ db, job_id: 1, file_id: 881 }).made_file_ids).toEqual([881]);
});

test("a job with no params gets them", () => {
    expect(record({ db: setup(), job_id: 2, file_id: 5 })).toEqual({ made_file_ids: [5] });
});
