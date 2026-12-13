import { expect, test } from "bun:test";
import { TurnRules } from "./shared";

test("the turn rules put a required closing call beside the text instead of inviting text alone", () => {
    expect(TurnRules).not.toContain("empty tool_calls array for text alone");
    expect(TurnRules).toContain("send_reply");
    expect(TurnRules).toContain("text without it is never sent");
});
