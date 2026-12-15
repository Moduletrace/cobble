import { describe, expect, test } from "bun:test";
import type { HarnessMessage } from "../types";
import summarizeOldToolResults from "./summarize-old-tool-results";

const big = (label: string) => `${label} row with /srv/data/file.csv and error 42\n`.repeat(400);

const transcript = (): HarnessMessage[] => [
    { role: "user", content: "check the logs" },
    { role: "assistant", content: null, tool_calls: [{ id: "a", name: "computer_bash", arguments: "{}" }] },
    { role: "tool", tool_call_id: "a", content: big("first") },
    { role: "assistant", content: null, tool_calls: [{ id: "b", name: "computer_bash", arguments: "{}" }] },
    { role: "tool", tool_call_id: "b", content: big("second") },
    { role: "user", content: "and now?" },
    { role: "assistant", content: "looking" },
    { role: "user", content: "go" },
    { role: "assistant", content: "ok" },
    { role: "user", content: "thanks" },
];

describe("summarizeOldToolResults", () => {
    test("under budget changes nothing", async () => {
        const t = transcript();
        let calls = 0;

        const replaced = await summarizeOldToolResults({
            system: "s",
            transcript: t,
            working_tokens: 1_000_000,
            summarize: async () => (calls++, "x"),
        });

        expect(replaced).toBe(0);
        expect(calls).toBe(0);
    });

    test("over budget, the oldest large results are replaced by their summary", async () => {
        const t = transcript();

        const replaced = await summarizeOldToolResults({
            system: "s",
            transcript: t,
            working_tokens: 8000,
            summarize: async () => "Found error 42 in /srv/data/file.csv.",
        });

        expect(replaced).toBeGreaterThan(0);
        expect(t[2]!.role == "tool" && t[2]!.content).toContain("[Summarized:");
        expect(t[2]!.role == "tool" && t[2]!.content).toContain("computer_bash output");
        expect(t[2]!.role == "tool" && t[2]!.content).toContain("Found error 42");
    });

    test("no summary leaves the result for the trim", async () => {
        const t = transcript();
        const before = JSON.stringify(t);

        const replaced = await summarizeOldToolResults({
            system: "s",
            transcript: t,
            working_tokens: 8000,
            summarize: async () => null,
        });

        expect(replaced).toBe(0);
        expect(JSON.stringify(t)).toBe(before);
    });

    test("already summarized or trimmed results are skipped", async () => {
        const t = transcript();
        (t[2] as { content: string }).content = `[Summarized: x]\n${big("a")}`;
        (t[4] as { content: string }).content = `${big("b")}[Trimmed: 5 characters]`;
        let calls = 0;

        await summarizeOldToolResults({
            system: "s",
            transcript: t,
            working_tokens: 8000,
            summarize: async () => (calls++, "x"),
        });

        expect(calls).toBe(0);
    });
});
