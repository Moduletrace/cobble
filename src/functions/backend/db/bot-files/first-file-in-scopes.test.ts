import { describe, expect, test } from "bun:test";
import firstFileInScopes from "./first-file-in-scopes";

const scopes = [
    { scope: "bot" as const, owner_id: 5 },
    { scope: "workspace" as const, owner_id: 3 },
];
const own = { id: 2, scope: "bot" as const, owner_id: 5 };
const shared = { id: 1, scope: "workspace" as const, owner_id: 3 };
const other = { id: 3, scope: "bot" as const, owner_id: 9 };

describe("firstFileInScopes", () => {
    test("the run's own file comes first, whatever order they were saved in", () => {
        expect(firstFileInScopes({ files: [shared, other, own], scopes })).toEqual(own);
    });

    test("else a shared one it reaches", () => {
        expect(firstFileInScopes({ files: [other, shared], scopes })).toEqual(shared);
    });

    test("never another bot's", () => {
        expect(firstFileInScopes({ files: [other], scopes })).toBeUndefined();
    });
});
