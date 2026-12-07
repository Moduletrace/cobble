import { describe, expect, test } from "bun:test";
import parseInfraProposalRow from "./parse-infra-proposal-row";

describe("parseInfraProposalRow", () => {
    test("keeps every action it stores, delete included", () => {
        for (const action of ["create", "change", "delete"] as const) {
            expect(parseInfraProposalRow({ row: { id: 1, kind: "container", action, data: "{}", user_id: 1, bot_id: 1 } as never }).action).toBe(action);
        }
    });
});
