import { describe, expect, test } from "bun:test";
import type { BotTraceJob, BotTraceRow, MessageDetailsCall } from "@/src/types";
import callTurnEntries from "./call-turn-entries";

let next_id = 1;

function entry({
    kind,
    index,
    usage,
    name = null,
}: {
    kind: BotTraceRow["kind"];
    index: number;
    usage?: { prompt_tokens: number; completion_tokens: number };
    name?: string | null;
}): BotTraceRow {
    return {
        id: next_id++,
        created_at: 0,
        job_id: 1,
        bot_id: 1,
        kind,
        name,
        text: null,
        reasoning: null,
        arguments: null,
        result: null,
        metadata: JSON.stringify({ index, ...(usage ? { usage } : {}) }),
    };
}

function call({
    id,
    prompt,
    completion,
    harness = "text",
}: {
    id: number;
    prompt: number;
    completion: number;
    harness?: string;
}): MessageDetailsCall {
    return {
        id,
        created_at: 0,
        harness,
        provider_id: null,
        provider_name: null,
        provider_kind: null,
        model_slug: null,
        model_name: null,
        prompt_tokens: prompt,
        cached_tokens: 0,
        completion_tokens: completion,
        cost: null,
        settings: null,
    };
}

function job(traces: BotTraceRow[]): BotTraceJob {
    return { id: 1, kind: "reply", title: null, status: "completed", created_at: 0, traces };
}

describe("callTurnEntries", () => {
    test("pairs each text call with the turn of the same tokens and its step", () => {
        const trim = entry({ kind: "event", index: 1, name: "trimmed" });
        const first = entry({ kind: "turn", index: 0, usage: { prompt_tokens: 100, completion_tokens: 10 } });
        const tool = entry({ kind: "tool", index: 0, name: "read_file" });
        const second = entry({ kind: "turn", index: 1, usage: { prompt_tokens: 200, completion_tokens: 20 } });
        const review = entry({ kind: "event", index: 1, name: "review" });

        const result = callTurnEntries({
            calls: [call({ id: 7, prompt: 100, completion: 10 }), call({ id: 8, prompt: 200, completion: 20 })],
            jobs: [job([first, tool, trim, second, review])],
        });

        expect(result[7]?.map((row) => row.id)).toEqual([first.id, tool.id]);
        expect(result[8]?.map((row) => row.id)).toEqual([trim.id, second.id, review.id]);
    });

    test("leaves out calls that were no turn, and turns already taken", () => {
        const turn = entry({ kind: "turn", index: 0, usage: { prompt_tokens: 50, completion_tokens: 5 } });

        const result = callTurnEntries({
            calls: [
                call({ id: 1, prompt: 50, completion: 5, harness: "vision" }),
                call({ id: 2, prompt: 50, completion: 5 }),
                call({ id: 3, prompt: 50, completion: 5 }),
                call({ id: 4, prompt: 999, completion: 1 }),
            ],
            jobs: [job([turn])],
        });

        expect(Object.keys(result)).toEqual(["2"]);
    });

    test("a retried attempt's steps stay apart though their indexes repeat", () => {
        const first = entry({ kind: "turn", index: 0, usage: { prompt_tokens: 10, completion_tokens: 1 } });
        const first_tool = entry({ kind: "tool", index: 0, name: "list_files" });
        const again = entry({ kind: "turn", index: 0, usage: { prompt_tokens: 12, completion_tokens: 2 } });
        const again_tool = entry({ kind: "tool", index: 0, name: "read_file" });

        const result = callTurnEntries({
            calls: [call({ id: 1, prompt: 12, completion: 2 })],
            jobs: [job([first, first_tool, again, again_tool])],
        });

        expect(result[1]?.map((row) => row.id)).toEqual([again.id, again_tool.id]);
    });
});
