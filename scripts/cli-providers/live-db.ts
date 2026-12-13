import assert from "node:assert/strict";
import db from "@moduletrace/bun-sqlite";

export async function sql(statement: string, values: (string | number)[] = []) {
    const result = await db.sql<{ id: number; file: string; memory: string; title: string; status: string }>({
        sql: statement,
        values,
    });
    assert(result.success, String(result.error));
    return result.payload ?? [];
}
