import { afterAll, describe, expect, mock, test } from "bun:test";
import { Database } from "bun:sqlite";

const db = new Database(":memory:");

db.exec(`CREATE TABLE bot_files (id INTEGER, scope TEXT, owner_id INTEGER, path TEXT, media_id INTEGER);
    INSERT INTO bot_files VALUES
        (1, 'workspace', 3, 'docs/README.md', NULL),
        (2, 'bot', 5, 'docs/README.md', NULL),
        (3, 'bot', 9, 'secret.md', NULL),
        (4, 'workspace', 3, 'plan.md', NULL);`);

mock.module("@moduletrace/bun-sqlite", () => ({
    default: {
        sql: async ({ sql, values }: { sql: string; values: (string | number)[] }) => ({
            success: true,
            payload: db.query(sql).all(...values),
        }),
    },
}));

const { default: grabBotFile } = await import("./grab-bot-file");

afterAll(() => mock.restore());

const scopes = [
    { scope: "bot" as const, owner_id: 5 },
    { scope: "workspace" as const, owner_id: 3 },
];

describe("grabBotFile by path", () => {
    test("a path alone finds the run's own file first, then a shared one", async () => {
        expect((await grabBotFile({ scopes, path: "docs/README.md" }))?.id).toBe(2);
        expect((await grabBotFile({ scopes, path: "plan.md" }))?.id).toBe(4);
    });

    test("a path alone never reaches another bot's file", async () => {
        expect(await grabBotFile({ scopes, path: "secret.md" })).toBeNull();
    });

    test("a named directory is the only one looked in", async () => {
        expect((await grabBotFile({ scopes, scope: "workspace", owner_id: 3, path: "docs/README.md" }))?.id).toBe(1);
        expect(await grabBotFile({ scopes, scope: "bot", owner_id: 5, path: "plan.md" })).toBeNull();
        expect(await grabBotFile({ scopes, scope: "workspace", path: "plan.md" })).toBeNull();
        expect(await grabBotFile({ scopes, scope: "bot", owner_id: 9, path: "secret.md" })).toBeNull();
    });
});
