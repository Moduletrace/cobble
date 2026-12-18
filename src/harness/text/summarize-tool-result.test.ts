import { describe, expect, test } from "bun:test";
import { AppData } from "@/src/data/app-data";
import summarizeToolResult from "./summarize-tool-result";

const long = "x".repeat(AppData.SummarizeIntakeMinChars + 10);

describe("summarizeToolResult", () => {
    test("a long command output becomes its summary with a note", async () => {
        let focus = "";
        const out = await summarizeToolResult({
            name: "computer_bash",
            arguments: '{"command":"journalctl"}',
            text: long,
            ok: true,
            summarize: async (params) => ((focus = params.focus || ""), "3 errors, all error 42."),
        });

        expect(out).toContain("[Summarized:");
        expect(out).toContain("3 errors, all error 42.");
        expect(focus).toContain("journalctl");
    });

    test("short output, failures and other tools are kept as they are", async () => {
        const never = async () => {
            throw new Error("should not be called");
        };

        expect(await summarizeToolResult({ name: "computer_bash", arguments: "{}", text: "short", ok: true, summarize: never })).toBeNull();
        expect(await summarizeToolResult({ name: "computer_bash", arguments: "{}", text: long, ok: false, summarize: never })).toBeNull();
        expect(await summarizeToolResult({ name: "computer_read_file", arguments: "{}", text: long, ok: true, summarize: never })).toBeNull();
    });

    test("no summary keeps the result", async () => {
        expect(
            await summarizeToolResult({ name: "computer_bash", arguments: "{}", text: long, ok: true, summarize: async () => null }),
        ).toBeNull();
    });
});

test("research keeps original references with and without a summarizing model", async () => {
    const url = "https://example.org/article";
    const text = JSON.stringify({ request_id: "abc", results: [{ url, title: "Headline", content: long }] });
    for (const summary of [null, "Short summary."]) {
        const out = await summarizeToolResult({
            name: "tavily_search__tavily_search", arguments: "{}", text, ok: true, unattended: true, summarize: async () => summary,
        });
        expect(out).toContain(url);
        expect(out).toContain("abc");
        expect(out).toContain(summary ?? "Headline");
        expect(out!.length).toBeLessThan(4000);
    }
});
