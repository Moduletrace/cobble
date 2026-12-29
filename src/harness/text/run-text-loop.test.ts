import BlockedToolError from "../tools/blocked-tool-error";
import { afterAll, describe, expect, mock, test } from "bun:test";
import { z } from "zod";
import { AppData } from "@/src/data/app-data";
import { UnlimitedLimit } from "@/src/utils/run-limit";
import { alreadyRanToolNote, answerNotSentNote, closingFailedNote, closingMixedNote, closingNoTextNote, closingToolGoneNote, contextTrimmedNote, DroppedToolImageNote, repeatedAnswerNote, replyCardFailedNote, replyClosingFailedNote, replyClosingMixedNote, replyClosingRequiredNote, replyDraftNote, replyDraftRepeatNote, replyNoTextNote, StoppedRunNote, stuckToolNote, SupersededSnapshotNote, ToolImagesNote } from "@/src/data/harness-prompts";
import HarnessError from "../harness-error";
import type { HarnessCandidate, HarnessTool } from "../types";
import type { HarnessTrace } from "../trace/types";
import type { GenerateTextParams, GenerateTextResult } from "./generate-text";
import runTextLoop, {
    IncomingMessagesNote,
    RedraftNote,
    stepsLowNote,
    stepsLowWarningLeft,
    wrapUpPrompt,
} from "./run-text-loop";
import { WorkingContextReserveMax } from "./working-context";

/**
 * A reviewer that threw is logged (`logError`), and the log goes to the
 * install's database: the "db down" case below left 28 "Reviewing a reply
 * failed" rows in the dev install, read as a live review failing on every
 * reply. The log stays out of the database here; every other export of the
 * logger is kept as it is.
 */
const logger = await import("@/src/functions/backend/logger");

mock.module("@/src/functions/backend/logger", () => ({ ...logger, logError: async () => null }));

afterAll(() => {
    mock.restore();
});

const candidate: HarnessCandidate = {
    key: "1:m",
    provider: { id: 1, kind: "openrouter", base_url: "https://x.test" },
    model: {
        slug: "m",
        input_modalities: ["text"],
        output_modalities: ["text"],
        supports_tools: true,
    },
    source: "auto",
};

const memory: string[] = [];

const remember: HarnessTool<{ note: string }> = {
    name: "remember",
    description: "Keeps a note.",
    schema: z.object({ note: z.string() }),
    run: async ({ args }) => {
        memory.push(args.note);
        return "Saved.";
    },
};

const glance: HarnessTool<{ at: string }> = {
    name: "glance",
    description: "Looks at something.",
    schema: z.object({ at: z.string() }),
    run: async () => "Looked.",
};

const asked: string[] = [];

const askUser: HarnessTool<{ question: string }> = {
    name: "ask_user",
    description: "Asks the user.",
    schema: z.object({ question: z.string() }),
    run: async ({ args }) => {
        asked.push(args.question);
        return "Asked. The card is under the user's message.";
    },
};

const suggested: string[] = [];

const suggestNextSteps: HarnessTool<{ steps: string[] }> = {
    name: "suggest_next_steps",
    description: "Offers the next steps as buttons.",
    schema: z.object({ steps: z.array(z.string()) }),
    run: async ({ args }) => {
        suggested.push(...args.steps);
        return "Suggested. The buttons are under your message.";
    },
};

/**
 * An `ask_user` that behaves like the real one (`ask-user-tool.ts:69-73`):
 * once per run, and a re-ask throws. The shared `askUser` above always
 * succeeds, which is what hid the closing loop - a model told its card "was
 * not created" re-asks, the guard refuses it, and the note repeats. Each call
 * gives a fresh run its own flag.
 */
function guardedAskUser() {
    let asked = false;
    const questions: string[] = [];
    const tool: HarnessTool<{ question: string }> = {
        name: "ask_user",
        description: "Asks the user.",
        schema: z.object({ question: z.string() }),
        run: async ({ args }) => {
            if (asked) {
                throw new Error(
                    "You already asked the user in this run. Put every question in one ask_user call, then wait for their answers.",
                );
            }

            asked = true;
            questions.push(args.question);
            return "Asked. The card is under the user's message.";
        },
    };

    return { tool, questions };
}

/**
 * A fake model that plays back scripted turns and records what it saw.
 */
function scripted(turns: Partial<GenerateTextResult>[]) {
    const seen: GenerateTextParams[] = [];

    const generate = async (params: GenerateTextParams) => {
        seen.push(structuredClone({ ...params, signal: undefined }));
        const turn = turns[seen.length - 1] || { text: "Done." };

        return {
            text: null,
            tool_calls: [],
            candidate,
            ...turn,
        } as GenerateTextResult;
    };

    return { generate, seen };
}

const resolveCandidates = async () => [candidate];

describe("runTextLoop", () => {
    test("shows tool images after the results and keeps only the newest", async () => {
        let shots = 0;
        const screenshot: HarnessTool = {
            name: "screenshot",
            description: "Takes a screenshot.",
            schema: z.object({}),
            run: async () => {
                shots++;
                return {
                    text: "[Image 1: shown after the tool results]",
                    images: [{ url: `data:image/png;base64,${shots}`, focus: "the screen" }],
                };
            },
        };
        const rounds = AppData.HarnessToolImagesKept + 1;
        const { generate, seen } = scripted(
            Array.from({ length: rounds }, (_, index) => ({
                text: null,
                tool_calls: [{ id: `c${index}`, name: "screenshot", arguments: "{}" }],
            })),
        );

        await runTextLoop({
            system: "You are a bot.",
            messages: [{ role: "user", content: "Check the site." }],
            tools: [screenshot],
            generate,
            resolveCandidates,
        });

        const first = seen[1]!.messages;
        expect(first.slice(-2)).toEqual([
            { role: "tool", tool_call_id: "c0", content: "[Image 1: shown after the tool results]" },
            {
                role: "user",
                content: [
                    { type: "text", text: ToolImagesNote },
                    { type: "text", text: "From screenshot:" },
                    { type: "image", url: "data:image/png;base64,1", focus: "the screen", from_tool: true },
                ],
            },
        ]);

        const last = seen[rounds]!.messages;
        const parts = last.flatMap((message) =>
            message.role == "user" && typeof message.content != "string" ? message.content : [],
        );
        const images = parts.filter((part) => part.type == "image");

        expect(images.map((part) => part.type == "image" && part.url)).toEqual(
            Array.from({ length: AppData.HarnessToolImagesKept }, (_, index) => `data:image/png;base64,${index + 2}`),
        );
        expect(parts).toContainEqual({ type: "text", text: DroppedToolImageNote });
    });

    test("runs tools and feeds their results back until the model answers", async () => {
        memory.length = 0;
        const { generate, seen } = scripted([
            {
                text: "Noting that.",
                tool_calls: [
                    { id: "c1", name: "remember", arguments: `{"note":"tea"}` },
                ],
                usage: { prompt_tokens: 10, completion_tokens: 3, cost: 0.5 },
            },
            {
                text: "I'll remember you like tea.",
                usage: { prompt_tokens: 20, completion_tokens: 5 },
            },
        ]);
        const steps: number[] = [];

        const result = await runTextLoop({
            system: "You are a bot.",
            messages: [{ role: "user", content: "I like tea." }],
            tools: [remember],
            generate,
            resolveCandidates,
            onStep: ({ index }) => {
                steps.push(index);
            },
        });

        expect(result.text).toBe("I'll remember you like tea.");
        expect(result.steps).toBe(2);
        expect(steps).toEqual([0, 1]);
        expect(memory).toEqual(["tea"]);
        expect(result.usage).toEqual({
            prompt_tokens: 30,
            completion_tokens: 8,
            cost: 0.5,
        });
        expect(seen[0]!.messages[0]).toEqual({
            role: "system",
            content: "You are a bot.",
        });
        expect(seen[0]!.tools?.[0]?.name).toBe("remember");
        expect(seen[1]!.prefer_key).toBe("1:m");
        expect(seen[1]!.messages.slice(-3)).toEqual([
            {
                role: "assistant",
                content: "Noting that.",
                tool_calls: [
                    { id: "c1", name: "remember", arguments: `{"note":"tea"}` },
                ],
            },
            { role: "tool", tool_call_id: "c1", content: "Saved." },
            { role: "user", content: answerNotSentNote },
        ]);
    });

    test("asks the model to wrap up, without tools, after the last step", async () => {
        const loop_call = {
            tool_calls: [{ id: "c", name: "remember", arguments: `{"note":"x"}` }],
        };
        const { generate, seen } = scripted([
            loop_call,
            loop_call,
            { text: "Ran out of room; here's where I got to.", ...loop_call },
            { text: "Ran out of room; here's where I got to.", ...loop_call },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            max_steps: 2,
            generate,
            resolveCandidates,
        });

        expect(seen).toHaveLength(3);
        expect(seen[2]!.tools).toBe(undefined);
        expect(seen[2]!.messages.at(-1)).toMatchObject({ role: "user" });
        expect(seen[2]!.messages.at(-1)!.content).toContain(
            "The tools you actually called this run: remember x2.",
        );
        expect(result.tool_uses).toEqual([
            { name: "remember", ok: true },
            { name: "remember", ok: true },
        ]);
        expect(result.text).toBe("Ran out of room; here's where I got to.");
        expect(result.messages.at(-1)).toEqual({
            role: "assistant",
            content: "Ran out of room; here's where I got to.",
        });
    });

    test("a run with no step limit keeps going, and records the window it works to", async () => {
        memory.length = 0;
        /**
         * Two tools in turn: the same one 30 times in a row is a stuck run
         * now (`HarnessStuckToolRepeats`), which is not what this tests.
         */
        const loop_calls = [
            { tool_calls: [{ id: "c", name: "remember", arguments: `{"note":"x"}` }] },
            { tool_calls: [{ id: "c", name: "glance", arguments: `{"at":"x"}` }] },
        ];
        const turns = 30;
        const { generate, seen } = scripted(
            Array.from({ length: turns }, (_turn, index) => loop_calls[index % loop_calls.length]!),
        );

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember, glance],
            max_steps: UnlimitedLimit,
            generate,
            resolveCandidates,
        });

        expect(seen).toHaveLength(turns + 1);
        expect(result.steps).toBe(turns + 1);
        expect(result.text).toBe("Done.");
        expect(JSON.stringify(seen)).not.toContain("left in this run");
        expect(seen[0]!.limits).toEqual({
            steps: UnlimitedLimit,
            run_tokens: UnlimitedLimit,
            // The working context is a number even with no cap: the model's
            // window less the room its answer needs.
            context_tokens: AppData.HarnessUnknownContextWindow - WorkingContextReserveMax,
            system_tokens: 1,
            tools_tokens: expect.any(Number),
        });
    });

    test("at the wrap up, offers only the tools that save, then answers without any", async () => {
        const save: HarnessTool<{ path: string }> = {
            name: "write_file",
            description: "Saves a file.",
            schema: z.object({ path: z.string() }),
            run: async ({ args }) => `Saved ${args.path}.`,
        };
        const loop_call = {
            tool_calls: [{ id: "c", name: "remember", arguments: `{"note":"x"}` }],
        };
        const { generate, seen } = scripted([
            loop_call,
            {
                text: "Writing the report.",
                tool_calls: [{ id: "w", name: "write_file", arguments: `{"path":"report.md"}` }],
                usage: { prompt_tokens: 10, completion_tokens: 1 },
            },
            { text: "Report saved; here's what I found." },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "audit the disk" }],
            tools: [remember, save],
            max_steps: 1,
            generate,
            resolveCandidates,
        });

        expect(seen).toHaveLength(3);
        expect(seen[1]!.tools!.map((tool) => tool.name)).toEqual(["write_file"]);
        expect(seen[1]!.messages.at(-1)!.content).toContain("one turn to save what the user needs: write_file");
        expect(seen[2]!.tools).toBe(undefined);
        expect(result.tool_uses).toEqual([
            { name: "remember", ok: true },
            { name: "write_file", ok: true },
        ]);
        expect(result.text).toBe("Report saved; here's what I found.");
    });

    test("tells a saving turn that reaches for another tool what it may still call", async () => {
        const save: HarnessTool<{ path: string }> = {
            name: "write_file",
            description: "Saves a file.",
            schema: z.object({ path: z.string() }),
            run: async ({ args }) => `Saved ${args.path}.`,
        };
        const loop_call = {
            tool_calls: [{ id: "c", name: "remember", arguments: `{"note":"x"}` }],
        };
        const { generate, seen } = scripted([
            loop_call,
            { tool_calls: [{ id: "r", name: "remember", arguments: `{"note":"more"}` }] },
            {
                tool_calls: [{ id: "w", name: "write_file", arguments: `{"path":"report.md"}` }],
            },
            { text: "Report saved." },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "audit the disk" }],
            tools: [remember, save],
            max_steps: 1,
            generate,
            resolveCandidates,
        });

        expect(seen[2]!.messages.at(-1)!.content).toContain(
            "Only write_file can still be called in this run.",
        );
        expect(seen[3]!.tools).toBe(undefined);
        expect(result.tool_uses).toEqual([
            { name: "remember", ok: true },
            { name: "write_file", ok: true },
        ]);
        expect(result.text).toBe("Report saved.");
    });

    test("hands the work it can't finish to start_task at the wrap up", async () => {
        const hand_off: HarnessTool<{ brief: string }> = {
            name: "start_task",
            description: "Queues a run.",
            schema: z.object({ brief: z.string() }),
            run: async ({ args }) => `Run #7 queued: ${args.brief}`,
        };
        const loop_call = {
            tool_calls: [{ id: "c", name: "remember", arguments: `{"note":"x"}` }],
        };
        const { generate, seen } = scripted([
            loop_call,
            {
                tool_calls: [{ id: "t", name: "start_task", arguments: `{"brief":"write the piece"}` }],
            },
            { text: "Research done; the writing is queued as a run." },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "write the guide" }],
            tools: [remember, hand_off],
            max_steps: 1,
            generate,
            resolveCandidates,
        });

        expect(seen).toHaveLength(3);
        expect(seen[1]!.tools!.map((tool) => tool.name)).toEqual(["start_task"]);
        expect(seen[1]!.messages.at(-1)!.content).toContain(
            "one turn to hand the work on: start_task is still yours",
        );
        expect(seen[2]!.tools).toBe(undefined);
        expect(result.tool_uses).toEqual([
            { name: "remember", ok: true },
            { name: "start_task", ok: true },
        ]);
        expect(result.text).toBe("Research done; the writing is queued as a run.");
    });

    test("offers the saving tools and the hand off together", async () => {
        const save: HarnessTool<{ path: string }> = {
            name: "write_file",
            description: "Saves a file.",
            schema: z.object({ path: z.string() }),
            run: async ({ args }) => `Saved ${args.path}.`,
        };
        const hand_off: HarnessTool<{ brief: string }> = {
            name: "start_task",
            description: "Queues a run.",
            schema: z.object({ brief: z.string() }),
            run: async ({ args }) => `Run #7 queued: ${args.brief}`,
        };
        const loop_call = {
            tool_calls: [{ id: "c", name: "remember", arguments: `{"note":"x"}` }],
        };
        const { generate, seen } = scripted([
            loop_call,
            { text: "Saved what I have." },
        ]);

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "audit the disk" }],
            tools: [remember, save, hand_off],
            max_steps: 1,
            generate,
            resolveCandidates,
        });

        expect(seen[1]!.tools!.map((tool) => tool.name)).toEqual(["write_file", "start_task"]);
        const prompt = String(seen[1]!.messages.at(-1)!.content);

        expect(prompt).toContain("one turn to save what the user needs: write_file");
        expect(prompt).toContain("call start_task with a complete brief of what's left");
        expect(prompt).not.toContain("and nothing else");
    });

    test("a saving wrap up with nothing to hand off names only the save tools", () => {
        const prompt = wrapUpPrompt({
            uses: [],
            saving: ["write_file", "import_file"],
            hand_off: [],
        });

        expect(prompt).toContain("write_file and import_file are still yours");
        expect(prompt).toContain("and nothing else");
        expect(prompt).not.toContain("call  with");
        expect(prompt).not.toContain("start_task");
    });

    test("stops a run stuck on one tool and makes it report", async () => {
        const repeats = AppData.HarnessStuckToolRepeats;
        const { generate, seen } = scripted(
            Array.from({ length: repeats }, (_, index) => ({
                text: null,
                tool_calls: [{ id: `c${index}`, name: "remember", arguments: `{"note":"${index}"}` }],
            })),
        );

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            generate,
            resolveCandidates,
        });

        const prompts = seen.map((params) => String(params.messages.at(-1)!.content));

        expect(prompts.some((prompt) => prompt.includes(stuckToolNote({ name: "remember", repeats })))).toBe(true);
        expect(seen).toHaveLength(repeats + 1);
    });

    test("a tool called over and over that answers differently each time is not stuck", async () => {
        let counted = 0;
        const counter: HarnessTool<Record<string, never>> = {
            name: "count",
            description: "Counts.",
            schema: z.object({}),
            run: async () => `Line ${++counted}.`,
        };
        const calls = AppData.HarnessStuckToolRepeats + 2;
        const { generate, seen } = scripted(
            Array.from({ length: calls }, (_, index) => ({
                text: null,
                tool_calls: [{ id: `c${index}`, name: "count", arguments: `` }],
            })),
        );

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [counter],
            generate,
            resolveCandidates,
        });

        const prompts = seen.map((params) => String(params.messages.at(-1)!.content));

        expect(prompts.some((prompt) => prompt.includes("This run has called"))).toBe(false);
    });

    test("a run one call short of the limit is not stopped", async () => {
        const calls = AppData.HarnessStuckToolRepeats - 1;
        const { generate, seen } = scripted(
            Array.from({ length: calls }, (_, index) => ({
                text: null,
                tool_calls: [{ id: `c${index}`, name: "remember", arguments: `{"note":"${index}"}` }],
            })),
        );

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            generate,
            resolveCandidates,
        });

        const prompts = seen.map((params) => String(params.messages.at(-1)!.content));

        expect(prompts.some((prompt) => prompt.includes("This run has called"))).toBe(false);
    });

    test("warns once, a few steps before the wrap up, in a long enough run", async () => {
        const max_steps = AppData.HarnessStepsLowMinSteps;
        const loop_call = {
            tool_calls: [{ id: "c", name: "remember", arguments: `{"note":"x"}` }],
        };
        const { generate, seen } = scripted(Array.from({ length: max_steps + 1 }, () => loop_call));

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            max_steps,
            generate,
            resolveCandidates,
        });

        const left = stepsLowWarningLeft({ max_steps });
        const warned_at = max_steps - left;
        const note = stepsLowNote({ left });
        const warnings = seen.map((call) => call.messages.filter((m) => m.role == "user" && String(m.content).includes(note)).length);

        expect(warnings[warned_at - 1]).toBe(0);
        expect(warnings[warned_at]).toBe(1);
        expect(seen[warned_at]!.messages.at(-1)).toEqual({ role: "user", content: note });
        expect(warnings.at(-1)).toBe(1);
    });

    test("warns a long run early enough to write its report", () => {
        /**
         * A 200 step audit once measured to its last step with the report
         * unwritten: the warning has to reach it with real room left.
         */
        expect(stepsLowWarningLeft({ max_steps: 200 })).toBe(
            Math.ceil(200 * AppData.HarnessStepsLowWarnShare),
        );
        expect(stepsLowWarningLeft({ max_steps: 20 })).toBe(AppData.HarnessStepsLowWarning);
    });

    test("doesn't warn a short run", async () => {
        const loop_call = {
            tool_calls: [{ id: "c", name: "remember", arguments: `{"note":"x"}` }],
        };
        const { generate, seen } = scripted([loop_call, loop_call, { text: "Done." }]);

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            max_steps: 2,
            generate,
            resolveCandidates,
        });

        expect(JSON.stringify(seen)).not.toContain("left in this run");
    });

    test("records failed tool calls, and tells the wrap up so", async () => {
        const { generate, seen } = scripted([
            { tool_calls: [{ id: "c", name: "missing_tool", arguments: "{}" }] },
            { text: "Couldn't do it." },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            max_steps: 1,
            generate,
            resolveCandidates,
        });

        expect(result.tool_uses).toEqual([{ name: "missing_tool", ok: false }]);
        expect(seen[1]!.messages.at(-1)!.content).toContain(
            "The tools you actually called this run: missing_tool (failed).",
        );
    });

    test("stops when cancelled", async () => {
        const controller = new AbortController();
        controller.abort();

        const error = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            signal: controller.signal,
            generate: scripted([]).generate,
            resolveCandidates,
        }).catch((e) => e);

        expect(error).toBeInstanceOf(HarnessError);
        expect(error.code).toBe("aborted");
    });

    test("takes in what the user wrote while tools ran, before the next turn", async () => {
        memory.length = 0;
        const { generate, seen } = scripted([
            { tool_calls: [{ id: "c1", name: "remember", arguments: `{"note":"tea"}` }] },
            { text: "Coffee it is." },
        ]);
        const arrivals = [[{ role: "user" as const, content: "Actually, coffee." }]];

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "I like tea." }],
            tools: [remember],
            generate,
            resolveCandidates,
            incoming: async () => arrivals.shift() || [],
        });

        expect(result.text).toBe("Coffee it is.");
        expect(seen).toHaveLength(2);
        expect(seen[1]!.messages.slice(-2)).toEqual([
            { role: "tool", tool_call_id: "c1", content: "Saved." },
            { role: "user", content: `${IncomingMessagesNote}\n\nActually, coffee.` },
        ]);
    });

    test("writes an answer again when the user wrote past it, keeping the draft and tool turns", async () => {
        const { generate, seen } = scripted([
            { text: "Here's the summary in English." },
            { text: "Here's the summary in French." },
        ]);
        const arrivals = [
            [
                { role: "user" as const, content: "In French, please." },
                { role: "user" as const, content: "And short." },
            ],
        ];

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Summarise it." }],
            generate,
            resolveCandidates,
            incoming: async () => arrivals.shift() || [],
        });

        expect(result.text).toBe("Here's the summary in French.");
        expect(result.steps).toBe(2);
        expect(seen[1]!.messages.slice(-2)).toEqual([
            { role: "assistant", content: "Here's the summary in English." },
            {
                role: "user",
                content: `${RedraftNote}\n\nIn French, please.\n\nAnd short.`,
            },
        ]);
    });

    test("joins files from new messages onto the same user turn", async () => {
        const { generate, seen } = scripted([{ text: "Draft." }, { text: "With the photo." }]);
        const arrivals = [
            [
                {
                    role: "user" as const,
                    content: [
                        { type: "text" as const, text: "Use this one." },
                        { type: "image" as const, url: "data:image/png;base64,x" },
                    ],
                },
            ],
        ];

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Write the caption." }],
            generate,
            resolveCandidates,
            incoming: async () => arrivals.shift() || [],
        });

        expect(seen[1]!.messages.at(-1)).toEqual({
            role: "user",
            content: [
                { type: "text", text: RedraftNote },
                { type: "text", text: "Use this one." },
                { type: "image", url: "data:image/png;base64,x" },
            ],
        });
    });

    test("returns at once when nothing new came in", async () => {
        const { generate, seen } = scripted([{ text: "Hi." }]);
        let looks = 0;

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Hello" }],
            generate,
            resolveCandidates,
            incoming: async () => {
                looks++;
                return [];
            },
        });

        expect(result.text).toBe("Hi.");
        expect(seen).toHaveLength(1);
        expect(looks).toBe(1);
    });

    test("doesn't redraft the wrap up: a later reply picks the new messages up", async () => {
        const loop_call = {
            tool_calls: [{ id: "c", name: "remember", arguments: `{"note":"x"}` }],
        };
        const { generate, seen } = scripted([loop_call, { text: "Out of steps." }]);
        let looks = 0;

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            max_steps: 1,
            generate,
            resolveCandidates,
            incoming: async () => {
                looks++;
                return looks == 1 ? [{ role: "user", content: "Also this." }] : [];
            },
        });

        expect(result.text).toBe("Out of steps.");
        expect(seen).toHaveLength(2);
        expect(looks).toBe(1);
        expect(typeof seen[1]!.messages.at(-1)!.content).toBe("string");
        expect(seen[1]!.messages.at(-1)!.content).toContain("Also this.");
        expect(seen[1]!.messages.at(-1)!.content).toContain("You've used every step");
    });

    test("tells the run its own notes with what came in", async () => {
        const { generate, seen } = scripted([
            { tool_calls: [{ id: "c1", name: "remember", arguments: `{"note":"x"}` }] },
            { text: "Report." },
            { text: "Report, corrected." },
        ]);
        const arrivals = [
            [{ role: "user" as const, content: "Use photos too." }],
            [{ role: "user" as const, content: "And keep it short." }],
        ];

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Brief." }],
            tools: [remember],
            generate,
            resolveCandidates,
            incoming: async () => arrivals.shift() || [],
            incoming_notes: { working: "Working note.", redraft: "Redraft note." },
        });

        expect(result.text).toBe("Report, corrected.");
        expect(seen[1]!.messages.at(-1)).toEqual({ role: "user", content: "Working note.\n\nUse photos too." });
        expect(seen[2]!.messages.at(-1)).toEqual({ role: "user", content: "Redraft note.\n\nAnd keep it short." });
    });

    test("with a wrap up note, takes in what came in by the wrap up before it", async () => {
        const loop_call = {
            tool_calls: [{ id: "c", name: "remember", arguments: `{"note":"x"}` }],
        };
        const { generate, seen } = scripted([loop_call, { text: "Out of steps." }]);
        let looks = 0;

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            max_steps: 1,
            generate,
            resolveCandidates,
            incoming: async () => {
                looks++;
                return looks == 2 ? [{ role: "user", content: "Late correction." }] : [];
            },
            incoming_notes: { wrap_up: "Too late to act." },
        });

        expect(looks).toBe(2);
        const last = seen[1]!.messages.at(-1)!.content as string;
        expect(last).toContain("Too late to act.\n\nLate correction.");
        expect(last.indexOf("Late correction.")).toBeLessThan(last.indexOf("You've used every step"));
    });

    test("writes an answer the review faults again, with its note and the tool calls", async () => {
        const { generate, seen } = scripted([
            { text: null, tool_calls: [{ id: "c1", name: "remember", arguments: '{"note":"x"}' }] },
            { text: "I'm scanning now. Scan done: 5 contests." },
            { text: "I haven't scanned yet." },
            { text: "never reached" },
        ]);
        const reviewed: { text: string; tools: string[] }[] = [];

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Scan." }],
            tools: [remember],
            generate,
            resolveCandidates,
            review: async ({ text, tool_uses }) => {
                reviewed.push({ text, tools: tool_uses.map((use) => use.name) });
                return text.includes("Scan done") ? "Not sent: nothing scanned." : null;
            },
        });

        expect(result.text).toBe("I haven't scanned yet.");
        expect(reviewed).toEqual([
            { text: "I'm scanning now. Scan done: 5 contests.", tools: ["remember"] },
            { text: "I haven't scanned yet.", tools: ["remember"] },
        ]);
        expect(seen[2]!.messages.slice(-2)).toEqual([
            { role: "assistant", content: "I'm scanning now. Scan done: 5 contests." },
            { role: "user", content: "Not sent: nothing scanned." },
        ]);
    });

    test("stops without an answer once every rewrite is faulted, and says why", async () => {
        const { generate } = scripted([
            { text: "I'm resuming the export now." },
            { text: "I'm still resuming the export." },
            { text: "Resuming." },
            { text: "never reached" },
        ]);
        let reviews = 0;

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Export it." }],
            generate,
            resolveCandidates,
            review: async () => {
                reviews++;
                return "Not sent: nothing is running.";
            },
        });

        expect(reviews).toBe(AppData.HarnessReviewRewrites + 1);
        expect(result.text).toBe("");
        expect(result.review_note).toBe("Not sent: nothing is running.");
    });

    test("reviews a rewrite that lands on the wrap up, and refuses it there", async () => {
        const { generate, seen } = scripted([
            { text: "I'm scanning now. Scan done: 5 contests." },
            { text: "Scan done: 5 contests, still going." },
        ]);
        const reviewed: string[] = [];

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Scan the contests." }],
            max_steps: 1,
            generate,
            resolveCandidates,
            review: async ({ text }) => {
                reviewed.push(text);
                return "Not sent: nothing is running.";
            },
        });

        expect(reviewed).toEqual([
            "I'm scanning now. Scan done: 5 contests.",
            "Scan done: 5 contests, still going.",
        ]);
        expect(seen).toHaveLength(2);
        expect(result.text).toBe("");
        expect(result.review_note).toBe("Not sent: nothing is running.");
    });

    test("a repair that leaves a dead ref behind is checked again, not shipped (M3)", async () => {
        const faulty = "I'm scanning now. [file:99] has the results.";
        const { generate } = scripted([
            { text: faulty },
            { text: faulty },
            { text: faulty },
            { text: "never reached" },
        ]);
        let reviews = 0;

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Scan." }],
            generate,
            resolveCandidates,
            review: async ({ text }) => {
                reviews++;
                return text.includes("[file:99]") ? "You named [file:99], which isn't there for the user." : null;
            },
        });

        // The claim of work under way is repairable, but the dead ref is
        // not: the repaired text is checked again and refused, so the dead
        // ref never ships in the shortcut's output.
        expect(result.text).toBe("");
        expect(result.review_note).toBe("You named [file:99], which isn't there for the user.");
        expect(reviews).toBe(AppData.HarnessReviewRewrites + 2);
    });

    test("tells a model that wrote the same message back it did, rather than spending a rewrite on a copy", async () => {
        const { generate, seen } = scripted([
            { text: "I'm resuming now and will report back." },
            { text: "I'm resuming now and will report back." },
            { text: "Nothing is running." },
            { text: "never reached" },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Export it." }],
            generate,
            resolveCandidates,
            review: async ({ text }) => (text === "Nothing is running." ? null : "Not sent: nothing is running."),
        });

        expect(result.text).toBe("Nothing is running.");
        expect(seen[1]!.messages.at(-1)!.content).toBe("Not sent: nothing is running.");
        expect(seen[2]!.messages.at(-1)!.content).toBe(
            `Not sent: nothing is running.\n\n${repeatedAnswerNote}`,
        );
        expect(seen.length).toBe(3);
    });

    test("lets the answer through when the review passes it or throws", async () => {
        for (const review of [async () => null, async () => Promise.reject(new Error("db down"))]) {
            const { generate, seen } = scripted([{ text: "Fine." }]);

            const result = await runTextLoop({
                system: "s",
                messages: [{ role: "user", content: "Hi." }],
                generate,
                resolveCandidates,
                review,
            });

            expect(result.text).toBe("Fine.");
            expect(seen.length).toBe(1);
        }
    });

    test("doesn't review the wrap up", async () => {
        const { generate } = scripted([
            { text: null, tool_calls: [{ id: "c1", name: "remember", arguments: '{"note":"x"}' }] },
            { text: "Out of steps." },
        ]);
        let reviews = 0;

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Go." }],
            tools: [remember],
            max_steps: 1,
            generate,
            resolveCandidates,
            review: async () => {
                reviews++;
                return "Not sent.";
            },
        });

        expect(result.text).toBe("Out of steps.");
        expect(reviews).toBe(0);
    });

    test("wraps up once the run has spent its token budget", async () => {
        const loop_call = {
            tool_calls: [{ id: "c", name: "remember", arguments: `{"note":"x"}` }],
            usage: { prompt_tokens: 600, completion_tokens: 1 },
        };
        const { generate, seen } = scripted([loop_call, loop_call, { text: "Stopping here.", ...loop_call }]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            max_prompt_tokens: 1000,
            generate,
            resolveCandidates,
        });

        expect(seen).toHaveLength(3);
        expect(seen[2]!.tools).toBe(undefined);
        expect(seen[2]!.messages.at(-1)!.content).toContain("This run has used all the tokens it may spend.");
        expect(result.text).toBe("Stopping here.");
    });

    test("keeps only the newest page snapshot in the transcript", async () => {
        let page = 0;
        const snapshot: HarnessTool = {
            name: "browser_snapshot",
            description: "Reads the page.",
            schema: z.object({}),
            run: async () => `page ${++page}`,
        };
        const snap = (id: string) => ({ tool_calls: [{ id, name: "browser_snapshot", arguments: "{}" }] });
        const { generate, seen } = scripted([snap("a"), snap("b")]);

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Look." }],
            tools: [snapshot],
            generate,
            resolveCandidates,
        });

        const tool_turns = seen[2]!.messages.filter((message) => message.role == "tool");

        expect(tool_turns.map((message) => message.content)).toEqual([SupersededSnapshotNote, "page 2"]);
    });

    test("lists deferred tools by name and gives their definitions once loaded", async () => {
        const big = "Does a thing. ".repeat(Math.ceil(AppData.HarnessDeferToolsMinChars / 14));
        const used: string[] = [];
        const extension = (name: string): HarnessTool => ({
            name,
            description: big,
            parameters: { type: "object", properties: {} },
            deferred: true,
            run: async () => {
                used.push(name);
                return "done";
            },
        });
        const { generate, seen } = scripted([
            { tool_calls: [{ id: "1", name: "load_tools", arguments: `{"names":["srv__a"]}` }] },
            { tool_calls: [{ id: "2", name: "srv__a", arguments: "{}" }] },
            { tool_calls: [{ id: "3", name: "srv__b", arguments: "{}" }] },
            { text: "Done." },
        ]);

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember, extension("srv__a"), extension("srv__b")],
            generate,
            resolveCandidates,
        });

        const names = (index: number) => seen[index]!.tools!.map((tool) => tool.name);

        expect(names(0)).toEqual(["remember", "load_tools"]);
        expect(String(seen[0]!.messages[0]!.content)).toContain("Tools you can load");
        expect(String(seen[0]!.messages[0]!.content)).toContain("- srv__a: Does a thing.");
        expect(names(1)).toEqual(["remember", "load_tools", "srv__a"]);
        expect(seen[1]!.messages.at(-1)!.content).toContain("Loaded: srv__a.");
        expect(names(3)).toEqual(["remember", "load_tools", "srv__a", "srv__b"]);
        expect(used).toEqual(["srv__a", "srv__b"]);
    });

    test("gives small deferred tools straight away", async () => {
        const small: HarnessTool = { ...remember, name: "srv__small", deferred: true };
        const { generate, seen } = scripted([{ text: "Hi." }]);

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember, small],
            generate,
            resolveCandidates,
        });

        expect(seen[0]!.tools!.map((tool) => tool.name)).toEqual(["remember", "srv__small"]);
        expect(String(seen[0]!.messages[0]!.content)).not.toContain("Tools you can load");
    });

    /**
     * A model with a small window, which is where a bot's own tool
     * definitions are a real share of the prompt (the default candidate
     * declares none, so its working context is ~936,000 tokens).
     */
    const narrow = async () => [{ ...candidate, model: { ...candidate.model, context_length: 20_000 } }];

    const bulk = (name: string, group?: string): HarnessTool => ({
        name,
        description: "Works on the tracker. ".repeat(220),
        parameters: { type: "object", properties: {} },
        group,
        deferred: true,
        run: async () => "done",
    });

    const family = ["list_tasks", "create_task", "update_task", "delete_task", "defer_task"].map((name) =>
        bulk(name, "tasks"),
    );

    test("defers a family of the bot's own tools once it is worth a load turn", async () => {
        const { generate, seen } = scripted([{ text: "Hi." }]);

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember, ...family],
            generate,
            resolveCandidates: narrow,
        });

        expect(seen[0]!.tools!.map((tool) => tool.name)).toEqual(["remember", "load_tools"]);
        expect(String(seen[0]!.messages[0]!.content)).toContain("Tools you can load");
        expect(String(seen[0]!.messages[0]!.content)).toContain(
            "- tasks: list_tasks, create_task, update_task, delete_task, defer_task (load the family by its name)",
        );
    });

    test("keeps the tools that end a run loaded, however big they are", async () => {
        const { generate, seen } = scripted([{ text: "Hi." }]);

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember, ...family, bulk("send_reply", "sessions"), bulk("write_file", "files")],
            generate,
            resolveCandidates: narrow,
        });

        const names = seen[0]!.tools!.map((tool) => tool.name);

        expect(names).toContain("send_reply");
        expect(names).toContain("write_file");
        expect(names).toContain("load_tools");
        expect(names).not.toContain("list_tasks");
    });

    test("Antigravity defers tools by UTF-8 prompt size even with an unknown window", async () => {
        for (const [char, deferred] of [["a", false], ["é", true]] as const) {
            const { generate, seen } = scripted([{ text: "Hi." }]);
            await runTextLoop({
                system: "s",
                messages: [{ role: "user", content: char.repeat(50_000) }],
                tools: [remember, ...family],
                generate,
                resolveCandidates: async () => [{ ...candidate, provider: { ...candidate.provider, kind: "antigravity" } }],
            });
            expect(seen[0]!.tools!.map(tool => tool.name)).toEqual(
                deferred ? ["remember", "load_tools"] : ["remember", ...family.map(tool => tool.name)],
            );
        }
    });

    test("defers its own tools on any window when the run asks for it, keeping the ones marked loaded", async () => {
        const { generate, seen } = scripted([{ text: "Hi." }]);
        const kept = { ...bulk("read_file", "files"), deferred: false };

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember, kept, ...family],
            defer_own_tools: true,
            generate,
            resolveCandidates,
        });

        expect(seen[0]!.tools!.map((tool) => tool.name)).toEqual(["remember", "read_file", "load_tools"]);
    });

    test("defers its own tools only once together they take a share of the context", async () => {
        // The same family on a model with room to spare: the turn a load
        // costs is not worth saving 7,000 tokens out of 936,000.
        const { generate, seen } = scripted([{ text: "Hi." }]);

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember, ...family],
            generate,
            resolveCandidates,
        });

        expect(seen[0]!.tools!.map((tool) => tool.name)).toEqual(["remember", ...family.map((tool) => tool.name)]);
    });

    test("stops at once when its own instructions alone are past the working context", async () => {
        const { generate, seen } = scripted([{ text: "never" }]);

        const call = runTextLoop({
            system: "x".repeat(3_000),
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            generate,
            resolveCandidates,
            context_budget: 100,
        });

        await expect(call).rejects.toBeInstanceOf(HarnessError);
        await expect(call).rejects.toThrow("stopped before its first answer");

        // Nothing was sent, and no turn was spent trimming its way to an
        // answer it could not write.
        expect(seen).toHaveLength(0);
    });
});

describe("runTextLoop repeated reads", () => {
    const readCall = ({ id, path }: { id: string; path: string }) => ({
        id,
        name: "read_file",
        arguments: JSON.stringify({ path }),
    });

    /**
     * A read that counts how often it actually ran, and a write that only
     * exists to change what a read would say.
     */
    const makeTools = () => {
        const counts = { reads: 0, writes: 0 };
        const read: HarnessTool<{ path: string }> = {
            name: "read_file",
            description: "Reads a file.",
            schema: z.object({ path: z.string() }),
            run: async ({ args }) => {
                counts.reads++;

                return `contents of ${args.path} (read ${counts.reads})`;
            },
        };
        const write: HarnessTool<{ path: string }> = {
            name: "write_file",
            description: "Writes a file.",
            schema: z.object({ path: z.string() }),
            run: async () => {
                counts.writes++;

                return "Saved.";
            },
        };

        return { tools: [read, write], counts };
    };

    test("answers a read repeated word for word from the first", async () => {
        const { tools, counts } = makeTools();
        const { generate, seen } = scripted([
            { text: null, tool_calls: [readCall({ id: "c1", path: "a.md" })] },
            { text: null, tool_calls: [readCall({ id: "c2", path: "a.md" })] },
            { text: "Done.", tool_calls: [] },
        ]);

        const result = await runTextLoop({
            system: "You are a bot.",
            messages: [{ role: "user", content: "Read a.md twice." }],
            tools,
            generate,
            resolveCandidates,
        });

        expect(counts.reads).toBe(1);
        expect(result.tool_uses.map((use) => use.ok)).toEqual([true, true]);

        const results = seen[2]!.messages.filter((message) => message.role == "tool");

        expect(results.map((message) => message.role == "tool" && message.content)).toEqual([
            "contents of a.md (read 1)",
            alreadyRanToolNote({ name: "read_file", step: 0 }),
        ]);
    });

    test("reads again after something may have written", async () => {
        const { tools, counts } = makeTools();
        const { generate, seen } = scripted([
            { text: null, tool_calls: [readCall({ id: "c1", path: "a.md" })] },
            { text: null, tool_calls: [{ id: "c2", name: "write_file", arguments: `{"path":"a.md"}` }] },
            { text: null, tool_calls: [readCall({ id: "c3", path: "a.md" })] },
            { text: "Done.", tool_calls: [] },
        ]);

        await runTextLoop({
            system: "You are a bot.",
            messages: [{ role: "user", content: "Update a.md." }],
            tools,
            generate,
            resolveCandidates,
        });

        expect(counts.reads).toBe(2);
        expect(counts.writes).toBe(1);

        const results = seen[3]!.messages.filter((message) => message.role == "tool");

        expect(results.map((message) => message.role == "tool" && message.content)).toEqual([
            "contents of a.md (read 1)",
            "Saved.",
            "contents of a.md (read 2)",
        ]);
    });

    test("reads a different file on its own", async () => {
        const { tools, counts } = makeTools();
        const { generate } = scripted([
            { text: null, tool_calls: [readCall({ id: "c1", path: "a.md" }), readCall({ id: "c2", path: "b.md" })] },
            { text: "Done.", tool_calls: [] },
        ]);

        await runTextLoop({
            system: "You are a bot.",
            messages: [{ role: "user", content: "Read both." }],
            tools,
            generate,
            resolveCandidates,
        });

        expect(counts.reads).toBe(2);
    });

    test("keeps its own answers apart from other runs", async () => {
        const { tools, counts } = makeTools();
        const turns = [
            { text: null, tool_calls: [readCall({ id: "c1", path: "a.md" })] },
            { text: "Done.", tool_calls: [] },
        ];
        const first = scripted(turns);

        await runTextLoop({
            system: "You are a bot.",
            messages: [{ role: "user", content: "Read a.md." }],
            tools,
            generate: first.generate,
            resolveCandidates,
        });

        const second = scripted(turns);

        await runTextLoop({
            system: "You are a bot.",
            messages: [{ role: "user", content: "Read a.md." }],
            tools,
            generate: second.generate,
            resolveCandidates,
        });

        expect(counts.reads).toBe(2);
    });

    test("traces a read it skipped as the step that answered it", async () => {
        const { tools, counts } = makeTools();
        const turns = [
            {
                text: null,
                tool_calls: [
                    readCall({ id: "c1", path: "a.md" }),
                    readCall({ id: "c2", path: "a.md" }),
                ],
            },
            { text: "Done.", tool_calls: [] },
        ];
        const { generate } = scripted(turns);
        const traces: HarnessTrace[] = [];

        await runTextLoop({
            system: "You are a bot.",
            messages: [{ role: "user", content: "Read a.md twice." }],
            tools,
            generate,
            resolveCandidates,
            trace: (entry) => {
                traces.push(entry);
            },
        });

        expect(counts.reads).toBe(1);

        const calls = traces.filter((entry) => entry.kind == "tool");

        expect(calls).toHaveLength(2);
        expect(calls[1]).toMatchObject({ repeat_of: 0, duration_ms: 0 });
    });
});

describe("runTextLoop trace", () => {
    test("keeps what it did as a trace: turns, tool calls and its own events", async () => {
        const { generate } = scripted([
            {
                text: "Noting that.",
                reasoning: "They told me what they drink.",
                tool_calls: [
                    { id: "c1", name: "remember", arguments: `{"note":"tea"}` },
                ],
                usage: { prompt_tokens: 10, completion_tokens: 3 },
                finish_reason: "tool_calls",
            },
            { text: "I'll remember you like tea.", finish_reason: "stop" },
        ]);
        const traces: HarnessTrace[] = [];

        const result = await runTextLoop({
            system: "You are a bot.",
            messages: [{ role: "user", content: "I like tea." }],
            tools: [remember],
            generate,
            resolveCandidates,
            trace: (entry) => {
                traces.push(entry);
            },
        });

        expect(result.text).toBe("I'll remember you like tea.");
        expect(traces.map((entry) => entry.kind)).toEqual(["turn", "tool", "event", "turn"]);
        expect(traces[0]).toMatchObject({
            kind: "turn",
            index: 0,
            text: "Noting that.",
            reasoning: "They told me what they drink.",
            model: "m",
            provider: null,
            tool_calls: [{ name: "remember", arguments: `{"note":"tea"}` }],
            usage: { prompt_tokens: 10, completion_tokens: 3 },
            finish_reason: "tool_calls",
        });
        expect(traces[1]).toMatchObject({
            kind: "tool",
            index: 0,
            name: "remember",
            arguments: `{"note":"tea"}`,
            result: "Saved.",
            ok: true,
            images: 0,
            repeat_of: null,
        });
        expect((traces[1] as { duration_ms: number }).duration_ms).toBeGreaterThanOrEqual(0);
        expect(traces[2]).toMatchObject({
            kind: "event",
            index: 0,
            name: "answer_not_sent",
            text: answerNotSentNote,
        });
        expect(traces[3]).toMatchObject({
            kind: "turn",
            index: 1,
            text: "I'll remember you like tea.",
            finish_reason: "stop",
        });
    });

    test("a trace that can't be kept never fails the run", async () => {
        const { generate } = scripted([{ text: "Done." }]);

        const result = await runTextLoop({
            system: "You are a bot.",
            messages: [{ role: "user", content: "Hello." }],
            generate,
            resolveCandidates,
            trace: () => {
                throw new Error("The database is full.");
            },
        });

        expect(result.text).toBe("Done.");
    });
});

describe("runTextLoop repeated failures", () => {
    const failing = (id: string) => ({
        id,
        name: "computer_bash",
        arguments: JSON.stringify({ command: "python3 rb.py 22" }),
    });

    const makeTools = () => {
        const counts = { commands: 0, writes: 0 };

        const bash: HarnessTool<{ command: string }> = {
            name: "computer_bash",
            description: "Runs a command.",
            schema: z.object({ command: z.string() }),
            run: async () => {
                counts.commands++;

                // A genuine tool failure (it throws), not a successful call
                // whose output happens to start with "Error:" (L1).
                throw new Error("Exit code: 1\nFileNotFoundError: plan/0.json");
            },
        };
        const write: HarnessTool<{ path: string }> = {
            name: "computer_write_file",
            description: "Writes a file.",
            schema: z.object({ path: z.string() }),
            run: async () => {
                counts.writes++;

                return "Written.";
            },
        };

        return { tools: [bash, write], counts };
    };

    test("answers an identical failing call from its failure, after one retry", async () => {
        const { tools, counts } = makeTools();
        const { generate, seen } = scripted([
            { tool_calls: [failing("c1")] },
            { tool_calls: [failing("c2")] },
            { tool_calls: [failing("c3")] },
            { text: "Blocked: the engine path is wrong." },
        ]);

        const result = await runTextLoop({
            system: "You are a bot.",
            messages: [{ role: "user", content: "Run it." }],
            tools,
            generate,
            resolveCandidates,
        });

        expect(counts.commands).toBe(1 + AppData.HarnessSameFailureRetries);
        expect(result.text).toBe("Blocked: the engine path is wrong.");

        const results = seen[3]!.messages.filter((message) => message.role == "tool");

        expect(String(results[2]!.content)).toContain("failed the same way each time");
        expect(result.tool_uses.filter((use) => !use.ok)).toHaveLength(3);
    });

    test("runs the same call again once something could have changed its answer", async () => {
        const { tools, counts } = makeTools();
        const { generate } = scripted([
            { tool_calls: [failing("c1")] },
            { tool_calls: [{ id: "c2", name: "computer_write_file", arguments: `{"path":"plan/22.json"}` }] },
            { tool_calls: [failing("c3")] },
            { text: "Done." },
        ]);

        await runTextLoop({
            system: "You are a bot.",
            messages: [{ role: "user", content: "Set the plan up, then run it." }],
            tools,
            generate,
            resolveCandidates,
        });

        expect(counts.writes).toBe(1);
        expect(counts.commands).toBe(2);
    });

    test("a successful call whose output starts with 'Error:' is not a failure (L1)", async () => {
        const counts = { commands: 0 };
        const bash: HarnessTool<{ command: string }> = {
            name: "computer_bash",
            description: "Runs a command.",
            schema: z.object({ command: z.string() }),
            run: async () => {
                counts.commands++;

                // The tool worked; the command's own output begins with
                // "Error:". The old prefix check counted this as a failure
                // and gave up after a retry; the ok flag does not.
                return "Error: Exit code: 1\nFileNotFoundError: plan/0.json";
            },
        };
        const { generate } = scripted([
            { tool_calls: [failing("c1")] },
            { tool_calls: [failing("c2")] },
            { tool_calls: [failing("c3")] },
            { text: "Done." },
        ]);

        const result = await runTextLoop({
            system: "You are a bot.",
            messages: [{ role: "user", content: "Run it." }],
            tools: [bash],
            generate,
            resolveCandidates,
        });

        expect(counts.commands).toBe(3);
        expect(result.tool_uses.every((use) => use.ok)).toBe(true);
        expect(result.text).toBe("Done.");
    });
});

describe("runTextLoop token warning", () => {
    test("says half the token budget is gone, once", async () => {
        const turn = {
            tool_calls: [{ id: "c", name: "remember", arguments: `{"note":"x"}` }],
            usage: { prompt_tokens: 300, completion_tokens: 1 },
        };
        const { generate, seen } = scripted([turn, turn, turn, turn, { text: "Landing it here." }]);

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            max_prompt_tokens: 1000,
            generate,
            resolveCandidates,
        });

        const warned = ({ turn }: { turn: number }) =>
            seen[turn]!.messages.filter(
                (message) =>
                    message.role == "user" &&
                    typeof message.content == "string" &&
                    message.content.includes("prompt tokens left in this run"),
            ).length;

        expect(warned({ turn: 1 })).toBe(0);
        expect(warned({ turn: 2 })).toBe(1);
        expect(warned({ turn: 4 })).toBe(1);
    });
});

describe("runTextLoop commit early", () => {
    const reading = (id: string) => ({
        tool_calls: [{ id, name: "remember", arguments: `{"note":"x"}` }],
        usage: { prompt_tokens: 300, completion_tokens: 1 },
    });
    const wrote = (id: string) => ({
        tool_calls: [{ id, name: "write_file", arguments: "{}" }],
        usage: { prompt_tokens: 300, completion_tokens: 1 },
    });
    const write_file: HarnessTool = {
        name: "write_file",
        description: "Writes a file.",
        schema: z.object({}),
        run: async () => "Written.",
    };
    const committed = ({ turn, seen }: { turn: number; seen: GenerateTextParams[] }) =>
        seen[turn]!.messages.filter(
            (message) =>
                message.role == "user" &&
                typeof message.content == "string" &&
                message.content.includes("nothing has been produced yet"),
        ).length;

    test("tells a run that has only been reading to land a piece of the work, once", async () => {
        const { generate, seen } = scripted([reading("a"), reading("b"), reading("c"), { text: "Done." }]);

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            max_prompt_tokens: 1000,
            generate,
            resolveCandidates,
        });

        expect(committed({ turn: 0, seen })).toBe(0);
        expect(committed({ turn: 1, seen })).toBe(1);
        expect(committed({ turn: 3, seen })).toBe(1);
    });

    test("says nothing to a run that has already written something", async () => {
        const { generate, seen } = scripted([wrote("a"), wrote("b"), wrote("c"), { text: "Done." }]);

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [write_file],
            max_prompt_tokens: 1000,
            generate,
            resolveCandidates,
        });

        expect(committed({ turn: 1, seen })).toBe(0);
        expect(committed({ turn: 3, seen })).toBe(0);
    });
});

describe("runTextLoop closing tools", () => {
    test("ends the run on the turn that answers and asks the user", async () => {
        asked.length = 0;
        const { generate, seen } = scripted([
            {
                text: "Eight articles are left: five in batch 2 and three in batch 3.",
                tool_calls: [
                    { id: "q1", name: "ask_user", arguments: `{"question":"Which date rule?"}` },
                ],
            },
            { text: "Still waiting on your answer." },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "How many articles are left?" }],
            tools: [askUser, remember],
            generate,
            resolveCandidates,
        });

        expect(result.text).toBe("Eight articles are left: five in batch 2 and three in batch 3.");
        expect(result.steps).toBe(1);
        expect(seen.length).toBe(1);
        expect(asked).toEqual(["Which date rule?"]);
    });

    test("ends the run on the turn that answers and offers what's next", async () => {
        suggested.length = 0;
        const { generate, seen } = scripted([
            {
                text: "PR #4: https://git.tben.me/Summit-Lending/main-site/pulls/4",
                tool_calls: [
                    { id: "s1", name: "suggest_next_steps", arguments: `{"steps":["Commit task 50"]}` },
                ],
            },
            { text: "Still open on my list: task 44, task 50." },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Send me the PR links." }],
            tools: [suggestNextSteps, remember],
            generate,
            resolveCandidates,
        });

        expect(result.text).toBe("PR #4: https://git.tben.me/Summit-Lending/main-site/pulls/4");
        expect(result.steps).toBe(1);
        expect(seen.length).toBe(1);
        expect(suggested).toEqual(["Commit task 50"]);
    });

    test("checks the answer before it goes out, and writes it again when the review sends it back", async () => {
        const { generate, seen } = scripted([
            {
                text: "Done: [file:99] has all of it.",
                tool_calls: [{ id: "q1", name: "ask_user", arguments: `{"question":"Next?"}` }],
            },
            {
                text: "Done: [file:12] has all of it.",
                tool_calls: [{ id: "q2", name: "ask_user", arguments: `{"question":"Next?"}` }],
            },
        ]);
        const notes = ["You named [file:99], which isn't there for the user."];

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "File it." }],
            tools: [askUser],
            generate,
            resolveCandidates,
            review: async () => notes.shift() || null,
        });

        expect(result.text).toBe("Done: [file:12] has all of it.");
        expect(result.steps).toBe(2);
        expect(seen[1]!.messages.at(-1)).toEqual({
            role: "user",
            content: "You named [file:99], which isn't there for the user.",
        });
    });

    test("keeps going when the card comes with real work", async () => {
        asked.length = 0;
        const { generate, seen } = scripted([
            {
                text: "Saved your preference and put the question up.",
                tool_calls: [
                    { id: "c1", name: "remember", arguments: `{"note":"links"}` },
                    { id: "q1", name: "ask_user", arguments: `{"question":"Which repo?"}` },
                ],
            },
            { text: "Noted. The question is under this message." },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Always send me the links." }],
            tools: [askUser, remember],
            generate,
            resolveCandidates,
        });

        expect(result.text).toBe("Noted. The question is under this message.");
        expect(result.steps).toBe(2);
        /**
         * The card worked, so the turn is mixed, not failed: the note says the
         * card is up and never to re-ask, not that it "was not created" (H1).
         * The model asks once and writes its answer next turn.
         */
        expect(asked).toEqual(["Which repo?"]);
        const notes = seen[1]!.messages.filter((message) => message.role == "user").map((message) => message.content);
        expect(notes).toContain(closingMixedNote);
        expect(notes).not.toContain(closingFailedNote);
    });

    test("a card the tool refused is not the end of the run", async () => {
        asked.length = 0;

        const { generate, seen } = scripted([
            {
                text: "Here are my questions:",
                tool_calls: [{ id: "q1", name: "ask_user", arguments: `{"question":5}` }],
            },
            {
                text: "Which date rule should the articles follow?",
                tool_calls: [{ id: "q2", name: "ask_user", arguments: `{"question":"Which date rule?"}` }],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Ask me which date rule." }],
            tools: [askUser, remember],
            generate,
            resolveCandidates,
        });

        /**
         * The card was never put up, so the answer promising one never went
         * out: the run was told and asked again.
         */
        expect(result.text).toBe("Which date rule should the articles follow?");
        expect(result.steps).toBe(2);
        expect(asked).toEqual(["Which date rule?"]);
        expect(seen[1]!.messages.at(-1)).toMatchObject({ role: "user", content: closingFailedNote });
    });

    test("a card with nothing said beside it is told once, then ends where it is", async () => {
        asked.length = 0;

        const { generate, seen } = scripted([
            {
                text: "",
                tool_calls: [{ id: "q1", name: "ask_user", arguments: `{"question":"Which date rule?"}` }],
            },
            {
                text: "  ",
                tool_calls: [{ id: "q2", name: "ask_user", arguments: `{"question":"Which date rule?"}` }],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Ask me which date rule." }],
            tools: [askUser, remember],
            generate,
            resolveCandidates,
        });

        /**
         * A card alone answers nothing, and going on would work on the very
         * thing it just asked about. Told once, then the run ends: an empty
         * answer fails the job with a reason the user can see, rather than
         * starting work nobody asked for.
         */
        expect(result.text).toBe("");
        expect(result.steps).toBe(2);
        expect(seen.length).toBe(2);
        expect(seen[1]!.messages.at(-1)).toMatchObject({ role: "user", content: closingNoTextNote });
    });

    test("a mixed turn whose card worked is not a failed card, and never re-asks", async () => {
        const { tool: ask, questions } = guardedAskUser();
        const write_file: HarnessTool<{ path: string; content: string }> = {
            name: "write_file",
            description: "Writes a file.",
            schema: z.object({ path: z.string(), content: z.string() }),
            run: async () => "Wrote the file.",
        };
        const { generate, seen } = scripted([
            {
                text: "Saved the report and put the question up.",
                tool_calls: [
                    { id: "q1", name: "ask_user", arguments: `{"question":"Which repo?"}` },
                    { id: "w1", name: "write_file", arguments: `{"path":"report.md","content":"hi"}` },
                ],
            },
            { text: "The report is saved; the question is under this message." },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Write the report and ask me which repo." }],
            tools: [ask, write_file],
            generate,
            resolveCandidates,
        });

        expect(result.text).toBe("The report is saved; the question is under this message.");
        expect(result.steps).toBe(2);
        expect(questions).toEqual(["Which repo?"]);
        const notes = seen[1]!.messages.filter((message) => message.role == "user").map((message) => message.content);
        expect(notes).toContain(closingMixedNote);
        expect(notes).not.toContain(closingFailedNote);
    });

    test("re-asking into the once-per-run guard ends after the bounded retries", async () => {
        const { tool: ask, questions } = guardedAskUser();
        /**
         * The card goes up with nothing said beside it (told once), then the
         * model keeps re-asking: the guard refuses every re-ask, so each turn
         * is a failed closing call. Without a bound this loops for the whole
         * budget (H1); with it the run ends on the answer it wrote.
         */
        const { generate, seen } = scripted([
            { text: "", tool_calls: [{ id: "q1", name: "ask_user", arguments: `{"question":"Which date rule?"}` }] },
            ...Array.from({ length: 5 }, (_, index) => ({
                text: "Waiting on your answer.",
                tool_calls: [{ id: `q${index + 2}`, name: "ask_user", arguments: `{"question":"Which date rule?"}` }],
            })),
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Ask me which date rule." }],
            tools: [ask],
            generate,
            resolveCandidates,
        });

        /** One no-text turn, then `MaxClosingRetries` failed retries, then the end. */
        expect(result.steps).toBe(AppData.MaxClosingRetries + 2);
        expect(seen.length).toBe(AppData.MaxClosingRetries + 2);
        expect(result.text).toBe("Waiting on your answer.");
        expect(questions).toEqual(["Which date rule?"]);
        expect(seen.some((turn) => turn.messages.some((message) => message.content == closingFailedNote))).toBe(true);
    });

    test("a review sent back on a closing answer does not trap", async () => {
        const { tool: ask, questions } = guardedAskUser();
        const { generate } = scripted([
            {
                text: "Done: [file:99] has all of it.",
                tool_calls: [{ id: "q1", name: "ask_user", arguments: `{"question":"Next?"}` }],
            },
            { text: "Done: [file:12] has all of it." },
        ]);
        const notes = ["You named [file:99], which isn't there for the user."];

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "File it." }],
            tools: [ask],
            generate,
            resolveCandidates,
            review: async () => notes.shift() || null,
        });

        /**
         * The card is already up, so the rewrite answers without re-asking
         * (the guard would refuse it); the run ends on the corrected answer.
         */
        expect(result.text).toBe("Done: [file:12] has all of it.");
        expect(result.steps).toBe(2);
        expect(questions).toEqual(["Next?"]);
    });
});

describe("runTextLoop required send_reply", () => {
    const sendReply: HarnessTool<{ status?: "done" | "working" | "blocked"; work?: unknown; message?: string; text?: string }> = {
        name: "send_reply",
        description: "Sends the message.",
        schema: z.object({
            status: z.enum(["done", "working", "blocked"]).optional(),
            work: z.unknown().optional(),
            message: z.string().optional(),
            text: z.string().optional(),
        }),
        run: async () => "Sent.",
    };

    test("a reply's text without send_reply is a draft, never the answer", async () => {
        const { generate, seen } = scripted([
            { text: "I'm generating the banner now." },
            {
                text: "Generated the banner.",
                tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"done"}` }],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Make a banner." }],
            tools: [sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("Generated the banner.");
        expect(result.steps).toBe(2);
        expect(seen[1]!.messages.some((message) => message.content === replyDraftNote)).toBe(true);
    });

    test("a run that keeps writing drafts fails instead of sending one", async () => {
        const { generate, seen } = scripted([{ text: "One." }, { text: "Two." }, { text: "Three." }]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Make a banner." }],
            tools: [sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("");
        expect(result.review_note).toBe(replyDraftNote);
        expect(seen.length).toBe(AppData.HarnessReplyDraftsMax + 1);
    });

    test("a second draft gets the repeat note and only the closing tools", async () => {
        const { generate, seen } = scripted([
            { text: "Task 42 is cancelled." },
            { text: "Task 42 is cancelled." },
            {
                text: "Task 42 is cancelled.",
                tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"done"}` }],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Merge them." }],
            tools: [remember, sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("Task 42 is cancelled.");
        expect(seen[1]!.tools!.map((tool) => tool.name)).toContain("remember");
        expect(seen[2]!.messages.some((message) => message.content === replyDraftRepeatNote)).toBe(true);
        expect(seen[2]!.tools!.map((tool) => tool.name)).toEqual(["send_reply"]);
    });

    test("a finished draft the review passes is sent as done once the reminders are spent", async () => {
        /**
         * Job 893: Haiku through a CLI wrote the same right answer three
         * times without send_reply, and the user got a failure instead.
         */
        const statuses: (string | undefined)[] = [];
        const { generate } = scripted([
            { text: "Task 42 is cancelled." },
            { text: "Task 42 is cancelled." },
            { text: "Task 42 is cancelled as a duplicate of task 7." },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Merge them." }],
            tools: [sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
            review: async ({ status }) => {
                statuses.push(status);
                return null;
            },
        });

        expect(result.text).toBe("Task 42 is cancelled as a duplicate of task 7.");
        expect(result.status).toBe("done");
        expect(result.review_note).toBeUndefined();
        expect(statuses).toEqual(["done"]);
    });

    test("a last draft the review refuses is not sent", async () => {
        const { generate } = scripted([{ text: "One." }, { text: "Two." }, { text: "I'm checking the logs now." }]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Why did it fail?" }],
            tools: [sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
            review: async () => "That message says work is under way, and nothing is running.",
        });

        expect(result.text).toBe("");
        expect(result.review_note).toBe("That message says work is under way, and nothing is running.");
    });

    test("a draft on the last wrap up turn fails instead of ending the loop", async () => {
        const { generate } = scripted([
            { tool_calls: [{ id: "c1", name: "remember", arguments: `{"note":"x"}` }] },
            { text: "First draft." },
            { text: "Second draft." },
            { text: "Final draft." },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Go." }],
            tools: [remember, sendReply],
            max_steps: 1,
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("");
        expect(result.review_note).toBe(replyDraftNote);
    });

    test("a stray call on the last turn is traced, and gets one more turn to answer", async () => {
        /**
         * Job 687 reached for a tool the run no longer had on its last turn:
         * the call and a finished report were dropped, the turn was never
         * traced, and the notice read as if the review had refused the text.
         */
        const { generate, seen } = scripted([
            { tool_calls: [{ id: "c1", name: "remember", arguments: `{"note":"x"}` }] },
            { text: "First draft." },
            { text: "Second draft." },
            { tool_calls: [{ id: "c2", name: "remember", arguments: `{"note":"again"}` }] },
            {
                text: "The report.",
                tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"done"}` }],
            },
        ]);
        const traces: HarnessTrace[] = [];

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Go." }],
            tools: [remember, sendReply],
            max_steps: 1,
            generate,
            resolveCandidates,
            require_closing_answer: true,
            trace: (entry) => {
                traces.push(entry);
            },
        });

        expect(seen).toHaveLength(5);
        expect(seen[4]!.tools!.map((tool) => tool.name)).toEqual(["send_reply"]);
        expect(seen[4]!.messages.at(-1)!.content).toContain(closingToolGoneNote);
        expect(traces.find((entry) => entry.kind === "turn" && entry.index === 3)).toMatchObject({
            text: null,
            tool_calls: [{ name: "remember", arguments: `{"note":"again"}` }],
        });
        expect(traces.find((entry) => entry.kind === "event" && entry.name === "closing_failed")).toMatchObject({
            index: 3,
        });
        expect(result.text).toBe("The report.");
        expect(result.tool_uses).toEqual([
            { name: "remember", ok: true },
            { name: "send_reply", ok: true },
        ]);
    });

    test("a second stray call on the last turn ends the run unsent", async () => {
        const { generate } = scripted([
            { tool_calls: [{ id: "c1", name: "remember", arguments: `{"note":"x"}` }] },
            { text: "First draft." },
            { text: "Second draft." },
            { tool_calls: [{ id: "c2", name: "remember", arguments: `{"note":"again"}` }] },
            { tool_calls: [{ id: "c3", name: "remember", arguments: `{"note":"and again"}` }] },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Go." }],
            tools: [remember, sendReply],
            max_steps: 1,
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("");
        expect(result.review_note).toBe(closingToolGoneNote);
    });

    test("passes send_reply's status to the review", async () => {
        const statuses: (string | undefined)[] = [];
        const { generate } = scripted([
            {
                text: "Working on it.",
                tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"working"}` }],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Make a banner." }],
            tools: [sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
            review: async ({ status }) => {
                statuses.push(status);
                return null;
            },
        });

        expect(statuses).toEqual(["working"]);
        expect(result.text).toBe("Working on it.");
    });

    test("send_reply's message wins over a shorter lead-in beside it", async () => {
        /**
         * The 24 Nov digest run wrote "Let me provide the summary." beside a
         * call carrying the whole report. The lead-in went out and the
         * report was lost.
         */
        const report = "**Done.** The digest has been built and sent.\n\n- Sent UID 19\n- Verified in Sent";
        const { generate } = scripted([
            {
                text: "The digest has been built and sent successfully. Let me provide the summary.",
                tool_calls: [
                    {
                        id: "s1",
                        name: "send_reply",
                        arguments: JSON.stringify({ status: "done", message: report }),
                    },
                ],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Send the digest." }],
            tools: [sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe(report);
    });

    test("a card alone doesn't close a reply that requires send_reply", async () => {
        asked.length = 0;
        const { generate, seen } = scripted([
            {
                text: "Which date rule?",
                tool_calls: [{ id: "q1", name: "ask_user", arguments: `{"question":"Which date rule?"}` }],
            },
            {
                text: "Asked. Waiting on your answer.",
                tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"done"}` }],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Ask me which date rule." }],
            tools: [askUser, sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("Asked. Waiting on your answer.");
        expect(asked).toEqual(["Which date rule?"]);
        expect(seen[1]!.messages.at(-1)).toMatchObject({ role: "user", content: replyClosingRequiredNote });
    });

    test("a card the tool refused beside a good send_reply names the card, not send_reply", async () => {
        /**
         * Job 699: `send_reply` returned ok and `suggest_next_steps` refused a
         * step over its length cap. The note said "send_reply did not go
         * through", so the model spent three turns re-writing a message that
         * had already shipped, and the trace logged closing_failed against the
         * wrong tool.
         */
        const cappedSteps: HarnessTool<{ steps: string[] }> = {
            name: "suggest_next_steps",
            description: "Offers the next steps as buttons.",
            schema: z.object({
                steps: z.array(z.string().max(AppData.BotSuggestionStepMaxChars, "Keep each step under 120 characters")),
            }),
            run: async ({ args }) => {
                suggested.push(...args.steps);
                return "Suggested. The buttons are under your message.";
            },
        };
        const long_step =
            "Summarise every tab open in the browser on the computer, name the ones you think are stale, and tell me which I can close today.";

        expect(long_step.length).toBeGreaterThan(AppData.BotSuggestionStepMaxChars);

        const { generate, seen } = scripted([
            {
                text: "Nine tabs are open.",
                tool_calls: [
                    { id: "s1", name: "send_reply", arguments: `{"status":"done"}` },
                    { id: "c1", name: "suggest_next_steps", arguments: JSON.stringify({ steps: [long_step] }) },
                ],
            },
            {
                text: "Nine tabs are open.",
                tool_calls: [
                    { id: "s2", name: "send_reply", arguments: `{"status":"done"}` },
                    { id: "c2", name: "suggest_next_steps", arguments: `{"steps":["Close the extras"]}` },
                ],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "What's open?" }],
            tools: [sendReply, cappedSteps],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(seen[1]!.messages.at(-1)).toMatchObject({
            role: "user",
            content: replyCardFailedNote({ tools: ["suggest_next_steps"] }),
        });
        expect(result.text).toBe("Nine tabs are open.");
        expect(result.tool_uses).toEqual([
            { name: "send_reply", ok: true },
            { name: "suggest_next_steps", ok: false },
            { name: "send_reply", ok: true },
            { name: "suggest_next_steps", ok: true },
        ]);
    });

    test("a send_reply that failed is still blamed, even beside a failed card", async () => {
        const failingSend: HarnessTool<{ status?: string }> = {
            name: "send_reply",
            description: "Sends the message.",
            schema: z.object({ status: z.string().optional() }),
            run: async () => {
                throw new Error('Status "working" needs work queued in the call.');
            },
        };
        const refusedSteps: HarnessTool<{ steps: string[] }> = {
            name: "suggest_next_steps",
            description: "Offers the next steps as buttons.",
            schema: z.object({ steps: z.array(z.string()) }),
            run: async () => {
                throw new Error("Keep each step under 120 characters");
            },
        };

        const { generate, seen } = scripted([
            {
                text: "I'm on it.",
                tool_calls: [
                    { id: "s1", name: "send_reply", arguments: `{"status":"working"}` },
                    { id: "c1", name: "suggest_next_steps", arguments: `{"steps":["Look again"]}` },
                ],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Check the browser." }],
            tools: [failingSend, refusedSteps],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        /**
         * Both closing calls failed, so the message never went out and the old
         * note is the right one: it names send_reply, which is what has to be
         * fixed. Only a card failing on its own takes the new note.
         */
        expect(seen[1]!.messages.at(-1)!.content).toBe(replyClosingFailedNote);
        expect(result.text).toBe("");
    });

    /**
     * Job 694: the first turn wrote the message beside an `ask_user` whose
     * options were objects, the second passed the questions as a string,
     * and the third put the card up with no text. The model was told
     * send_reply had failed (it was never called), the message from turn
     * one was lost, and the run failed with the card finally up.
     */
    test("a refused card is blamed on the card, keeps its message, and the run gets to close once it goes up", async () => {
        let card_calls = 0;
        const pickyAsk: HarnessTool<{ options: string[] }> = {
            name: "ask_user",
            description: "Asks the user.",
            schema: z.object({ options: z.array(z.string()) }),
            run: async () => {
                card_calls++;
                return "Asked. The card is on your message.";
            },
        };

        const { generate, seen } = scripted([
            {
                text: "Two decisions before I generate.",
                tool_calls: [{ id: "a1", name: "ask_user", arguments: `{"options":[{"label":"Crop"},{"label":"Keep"}]}` }],
            },
            { tool_calls: [{ id: "a2", name: "ask_user", arguments: `{"options":"[\\"Crop\\",\\"Keep\\"]"}` }] },
            { tool_calls: [{ id: "a3", name: "ask_user", arguments: `{"options":["Crop","Keep"]}` }] },
            { tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"done"}` }] },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Harden the prompt." }],
            tools: [sendReply, pickyAsk],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        const told = seen[1]!.messages.at(-1)!.content as string;

        expect(told).not.toBe(replyClosingFailedNote);
        expect(told).toContain("The card was not put up");
        expect(told).toContain("ask_user");
        expect(card_calls).toBe(1);
        expect(seen).toHaveLength(4);
        expect(result.review_note).toBeUndefined();
        expect(result.text).toBe("Two decisions before I generate.");
    });

    test("send_reply with no message beside it is told once", async () => {
        const { generate, seen } = scripted([
            { tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"done"}` }] },
            {
                text: "Here is the answer.",
                tool_calls: [{ id: "s2", name: "send_reply", arguments: `{"status":"done"}` }],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Answer me." }],
            tools: [sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("Here is the answer.");
        expect(seen[1]!.messages.at(-1)).toMatchObject({ role: "user", content: replyNoTextNote });
    });

    test("send_reply with no text does not ship the previous draft on the first pass", async () => {
        /**
         * The model spent its stop on the draft. The next turn only stamped
         * send_reply on it, and that draft went out mid-table with no turn
         * left for a follow-up. The first bare call is told to write the
         * message again.
         */
        const { generate, seen } = scripted([
            { text: "No, I didn't add it anywhere." },
            { tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"done"}` }] },
            {
                text: "No, I didn't add it anywhere.",
                tool_calls: [{ id: "s2", name: "send_reply", arguments: `{"status":"done"}` }],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Did you add a bot?" }],
            tools: [sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("No, I didn't add it anywhere.");
        expect(result.steps).toBe(3);
        expect(seen[2]!.messages.at(-1)).toMatchObject({ role: "user", content: replyNoTextNote });
    });

    test("a finished draft goes out only after the one reminder still gets no text", async () => {
        const { generate } = scripted([
            { text: "No, I didn't add it anywhere." },
            { tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"done"}` }] },
            { tool_calls: [{ id: "s2", name: "send_reply", arguments: `{"status":"done"}` }] },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Did you add a bot?" }],
            tools: [sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("No, I didn't add it anywhere.");
        expect(result.steps).toBe(3);
    });

    test("a tool turn between the draft and send_reply still gets the one reminder", async () => {
        const { generate, seen } = scripted([
            { text: "No, I didn't add it anywhere." },
            { tool_calls: [{ id: "c1", name: "remember", arguments: `{"note":"checked"}` }] },
            { tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"done"}` }] },
            { tool_calls: [{ id: "s2", name: "send_reply", arguments: `{"status":"done"}` }] },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Did you add a bot?" }],
            tools: [remember, sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("No, I didn't add it anywhere.");
        expect(result.steps).toBe(4);
        expect(seen[3]!.messages.at(-1)).toMatchObject({ role: "user", content: replyNoTextNote });
    });

    test("send_reply and suggest_next_steps in one turn end the run and keep both", async () => {
        suggested.length = 0;
        const { generate } = scripted([
            {
                text: "Both repos are scanned. Nothing was pulled in.",
                tool_calls: [
                    { id: "g1", name: "suggest_next_steps", arguments: `{"steps":["Pull email_frameworks.md in full"]}` },
                    { id: "s1", name: "send_reply", arguments: `{"status":"done"}` },
                ],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Scan the repos." }],
            tools: [suggestNextSteps, sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("Both repos are scanned. Nothing was pulled in.");
        expect(result.steps).toBe(1);
        expect(suggested).toEqual(["Pull email_frameworks.md in full"]);
        expect(result.tool_uses.map((use) => use.name)).toEqual(["suggest_next_steps", "send_reply"]);
    });

    test("send_reply beside a research tool is still mixed and unsent", async () => {
        const { generate, seen } = scripted([
            {
                text: "Scanned.",
                tool_calls: [
                    { id: "c1", name: "remember", arguments: `{"note":"scanned"}` },
                    { id: "s1", name: "send_reply", arguments: `{"status":"done"}` },
                ],
            },
            {
                text: "Scanned both repos.",
                tool_calls: [{ id: "s2", name: "send_reply", arguments: `{"status":"done"}` }],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Scan the repos." }],
            tools: [remember, sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("Scanned both repos.");
        expect(seen[1]!.messages.at(-1)).toMatchObject({ role: "user", content: replyClosingMixedNote });
    });

    test("a table that stops mid-row is sent back once, then goes out finished", async () => {
        const cut = ["| Skill | Focus |", "| **revops** | Lead routing"].join("\n");
        const whole = ["| Skill | Focus |", "| **revops** | Lead routing |"].join("\n");
        const { generate, seen } = scripted([
            {
                text: cut,
                tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"done"}` }],
            },
            {
                text: whole,
                tool_calls: [{ id: "s2", name: "send_reply", arguments: `{"status":"done"}` }],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Scan the repos." }],
            tools: [sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe(whole);
        expect(result.steps).toBe(2);
        expect(String(seen[1]!.messages.at(-1)!.content)).toContain("table row");
    });

    test("a cut-off draft is never carried, even after the reminder", async () => {
        const cut = ["| Skill | Focus |", "| **revops** | Lead routing"].join("\n");
        const { generate } = scripted([
            { text: cut },
            { tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"done"}` }] },
            { tool_calls: [{ id: "s2", name: "send_reply", arguments: `{"status":"done"}` }] },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Scan the repos." }],
            tools: [sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("");
        expect(result.review_note).toBe(replyNoTextNote);
    });

    test("a card is never paired with a message written earlier", async () => {
        /**
         * The first bare send_reply is told to write the message again.
         * Writing nothing the second time must not fill the card's turn
         * with the earlier sentence: the card asked something else, and
         * that sentence is not its answer.
         */
        asked.length = 0;
        const { generate, seen } = scripted([
            { text: "I checked the date rules." },
            { tool_calls: [{ id: "s0", name: "send_reply", arguments: `{"status":"done"}` }] },
            {
                tool_calls: [
                    { id: "q1", name: "ask_user", arguments: `{"question":"Which date rule?"}` },
                    { id: "s1", name: "send_reply", arguments: `{"status":"done"}` },
                ],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Ask me which date rule." }],
            tools: [askUser, sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("");
        expect(result.review_note).toBe(replyNoTextNote);
        expect(asked).toEqual(["Which date rule?"]);
        expect(seen[2]!.messages.some((message) => message.content === replyNoTextNote)).toBe(true);
    });

    test("the wrap up still offers send_reply", async () => {
        const { generate, seen } = scripted([
            { tool_calls: [{ id: "c1", name: "remember", arguments: `{"note":"x"}` }] },
            {
                text: "Report.",
                tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"done"}` }],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Go." }],
            tools: [remember, sendReply],
            max_steps: 1,
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(seen[1]!.tools!.map((tool) => tool.name)).toEqual(["send_reply"]);
        expect(result.text).toBe("Report.");
    });

    test("send_reply with text in tool arguments sends the message directly", async () => {
        const { generate } = scripted([
            {
                tool_calls: [
                    {
                        id: "s1",
                        name: "send_reply",
                        arguments: JSON.stringify({ status: "done", text: "Here is your skill." }),
                    },
                ],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Install skill." }],
            tools: [sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("Here is your skill.");
        expect(result.steps).toBe(1);
    });

    test("send_reply with message in tool arguments and no status defaults to done and sends the message", async () => {
        const { generate } = scripted([
            {
                tool_calls: [
                    {
                        id: "s1",
                        name: "send_reply",
                        arguments: JSON.stringify({ message: "Link-building next, as you picked." }),
                    },
                ],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "What next?" }],
            tools: [sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("Link-building next, as you picked.");
        expect(result.steps).toBe(1);
    });

    test("a message written beside a card goes out when send_reply follows alone", async () => {
        /**
         * Session 146, job 795: the model wrote the whole answer in the
         * turn that put the question up, the loop asked for `send_reply`,
         * and the next turn had nothing left to say. The sentence beside
         * the card is that card's sentence, so it is kept.
         */
        asked.length = 0;
        const { generate } = scripted([
            {
                text: "RevOps is proposed. Which skill should I take next?",
                tool_calls: [{ id: "q1", name: "ask_user", arguments: `{"question":"Which skill next?"}` }],
            },
            { tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"done"}` }] },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Propose RevOps, then ask me." }],
            tools: [askUser, sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toBe("RevOps is proposed. Which skill should I take next?");
        expect(result.steps).toBe(2);
        expect(asked).toEqual(["Which skill next?"]);
    });

    test("an answer the review sends back is never carried a second time", async () => {
        /**
         * Session 146, job 785: the refused draft stayed held, so every
         * later bare `send_reply` re-sent the same faulted text and used up
         * the whole rewrite budget. It is dropped with the refusal.
         */
        const reviewed: string[] = [];
        const notes = ["You named [proposal:999], which was never made."];
        const { generate } = scripted([
            { text: "Proposed [proposal:999] for you." },
            { tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"done"}` }] },
            { tool_calls: [{ id: "s2", name: "send_reply", arguments: `{"status":"done"}` }] },
            {
                text: "The proposal is up for you.",
                tool_calls: [{ id: "s3", name: "send_reply", arguments: `{"status":"done"}` }],
            },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Propose it." }],
            tools: [sendReply],
            generate,
            resolveCandidates,
            require_closing_answer: true,
            review: async ({ text }) => {
                reviewed.push(text);

                return notes.shift() || null;
            },
        });

        expect(result.text).toBe("The proposal is up for you.");
        expect(result.steps).toBe(4);
        expect(reviewed).toEqual(["Proposed [proposal:999] for you.", "The proposal is up for you."]);
    });
});

describe("runTextLoop answer not sent", () => {
    test("says once that a message written before a tool call never went out", async () => {
        const { generate, seen } = scripted([
            {
                text: "Here are the links.",
                tool_calls: [{ id: "c1", name: "remember", arguments: `{"note":"tea"}` }],
            },
            {
                text: "And the rest.",
                tool_calls: [{ id: "c2", name: "remember", arguments: `{"note":"coffee"}` }],
            },
            { text: "Here are the links. And the rest." },
        ]);

        const told = ({ turn }: { turn: number }) =>
            seen[turn]!.messages.filter((message) => message.content == answerNotSentNote).length;

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            generate,
            resolveCandidates,
        });

        expect(result.text).toBe("Here are the links. And the rest.");
        expect(told({ turn: 1 })).toBe(1);
        expect(told({ turn: 2 })).toBe(1);
    });

    test("says nothing when the turn made no tool call", async () => {
        const { generate, seen } = scripted([
            { text: "The answer.", tool_calls: [] },
        ]);

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            generate,
            resolveCandidates,
        });

        expect(seen.length).toBe(1);
    });
});

describe("runTextLoop over budget", () => {
    test("tells a run whose own request is over the working context, once", async () => {
        const brief = "x".repeat(30_000);
        /**
         * A phrase from `oversizedRequestNote`: the note's numbers are the
         * loop's own arithmetic, so only its fixed words are matched here.
         */
        const note = "larger than the working context this model may be sent";

        const { generate, seen } = scripted([
            { text: "One piece.", tool_calls: [{ id: "c1", name: "remember", arguments: `{"note":"a"}` }] },
            { text: "The answer." },
        ]);

        const told = ({ turn }: { turn: number }) =>
            seen[turn]!.messages.filter((message) => String(message.content).includes(note)).length;

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: brief }],
            tools: [remember],
            generate,
            resolveCandidates,
            context_budget: 4_000,
        });

        expect(result.text).toBe("The answer.");
        expect(told({ turn: 0 })).toBe(1);
        expect(told({ turn: 1 })).toBe(1);
        expect(seen[1]!.messages.some((message) => String(message.content).includes(brief))).toBe(true);
    });

    test("says nothing when the transcript fits, or when trimming was enough", async () => {
        const note = "larger than the working context this model may be sent";

        const { generate, seen } = scripted([
            { text: "One.", tool_calls: [{ id: "c1", name: "remember", arguments: `{"note":"a"}` }] },
            { text: "Two.", tool_calls: [{ id: "c2", name: "remember", arguments: `{"note":"b"}` }] },
            { text: "The answer." },
        ]);

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            generate,
            resolveCandidates,
            context_budget: 20_000,
        });

        expect(seen.flatMap((turn) => turn.messages).some((message) => String(message.content).includes(note))).toBe(
            false,
        );
    });
});

describe("runTextLoop trimming and wrap up notes", () => {
    /**
     * Every text part of a turn's messages, joined: a note is pushed onto the
     * user's own turn when that is the last one, so it is not a content value
     * of its own.
     */
    function runText(messages: { content: unknown }[]): string {
        return messages
            .map((message) =>
                typeof message.content == "string"
                    ? message.content
                    : ((message.content || []) as { type: string; text?: string }[])
                          .map((part) => (part.type == "text" ? part.text || "" : ""))
                          .join("\n"),
            )
            .join("\n");
    }

    test("tells the run when earlier tool output was trimmed, every few turns", async () => {
        const heavy: HarnessTool<{ n: number }> = {
            name: "heavy",
            description: "Returns a lot.",
            schema: z.object({ n: z.number() }),
            run: async () => "x".repeat(20_000),
        };
        const call = (n: number) => ({
            tool_calls: [{ id: `c${n}`, name: "heavy", arguments: `{"n":${n}}` }],
        });
        /**
         * `keep_last` is 4, so the first tool results are only trimmable from
         * the fourth turn on: seven rounds leave room for the three trims a
         * note waits for (`AppData.HarnessTrimNoteEvery`).
         */
        const { generate, seen } = scripted([
            call(1),
            call(2),
            call(3),
            call(4),
            call(5),
            call(6),
            call(7),
            { text: "Done." },
        ]);

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [heavy],
            max_steps: 10,
            context_budget: 1_500,
            generate,
            resolveCandidates,
        });

        const note = contextTrimmedNote({ trimmed: AppData.HarnessTrimNoteEvery });

        expect(seen.some((turn) => runText(turn.messages).includes(note))).toBe(true);
    });

    test("adds the machine's account of the work at the wrap up, and traces it", async () => {
        const loop_call = { tool_calls: [{ id: "c", name: "remember", arguments: `{"note":"x"}` }] };
        const { generate, seen } = scripted([loop_call, { text: "Ran out; here's where I got to." }]);
        const traces: HarnessTrace[] = [];
        const note = "# What is on disk now\n\n M src/server.ts";

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            max_steps: 1,
            wrap_up_note: () => note,
            generate,
            resolveCandidates,
            trace: (entry) => {
                traces.push(entry);
            },
        });

        expect(runText(seen[1]!.messages)).toContain(note);
        expect(traces.some((entry) => entry.kind == "event" && entry.name == "worktree")).toBe(true);
        expect(result.text).toBe("Ran out; here's where I got to.");
    });

    test("adds nothing when the machine has nothing to say", async () => {
        const loop_call = { tool_calls: [{ id: "c", name: "remember", arguments: `{"note":"x"}` }] };
        const { generate, seen } = scripted([loop_call, { text: "Done." }]);

        await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "go" }],
            tools: [remember],
            max_steps: 1,
            wrap_up_note: () => "",
            generate,
            resolveCandidates,
        });

        expect(runText(seen[1]!.messages)).not.toContain("What is on disk now");
    });
});

describe("runTextLoop stop", () => {
    const sendReply: HarnessTool<{ status?: "done" | "working" | "blocked"; message?: string }> = {
        name: "send_reply",
        description: "Sends the message.",
        schema: z.object({
            status: z.enum(["done", "working", "blocked"]).optional(),
            message: z.string().optional(),
        }),
        run: async () => "Sent.",
    };

    test("a stopped run drops the call in flight and writes what it did", async () => {
        const stop = new AbortController();
        const seen: GenerateTextParams[] = [];
        const generate = async (params: GenerateTextParams) => {
            seen.push(params);

            if (seen.length == 1) {
                stop.abort();
                throw new HarnessError({ message: "Cancelled.", code: "aborted" });
            }

            return {
                text: "Stopped. I read the file; the report is unwritten.",
                tool_calls: [{ id: "s1", name: "send_reply", arguments: `{"status":"done"}` }],
                candidate,
            } as GenerateTextResult;
        };

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Write the report." }],
            tools: [remember, sendReply],
            stop_signal: stop.signal,
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        expect(result.text).toContain("Stopped.");
        expect(result.status).toBe("done");
        expect(
            seen[1]!.messages.some(
                (message) => typeof message.content == "string" && message.content.includes(StoppedRunNote),
            ),
        ).toBe(true);
        expect(seen[1]!.tools?.map((tool) => tool.name)).toEqual(["send_reply"]);
    });

    test("a call the stop cuts off still answers every call of its turn", async () => {
        const stop = new AbortController();
        const cut: HarnessTool = {
            name: "glance",
            description: "Looks at something.",
            schema: z.object({ at: z.string() }),
            run: async () => {
                stop.abort();
                throw new HarnessError({ message: "Cancelled.", code: "aborted" });
            },
        };
        const { generate, seen } = scripted([
            {
                tool_calls: [
                    { id: "c1", name: "glance", arguments: `{"at":"one"}` },
                    { id: "c2", name: "glance", arguments: `{"at":"two"}` },
                ],
            },
            { text: "Stopped. I looked at one page.", tool_calls: [{ id: "s1", name: "send_reply", arguments: "{}" }] },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Check both." }],
            tools: [cut, sendReply],
            stop_signal: stop.signal,
            generate,
            resolveCandidates,
            require_closing_answer: true,
        });

        const tools = seen[1]!.messages.filter((message) => message.role == "tool");

        expect(tools).toEqual([
            { role: "tool", tool_call_id: "c1", content: "The user stopped this call." },
            { role: "tool", tool_call_id: "c2", content: "The user stopped this call." },
        ]);
        expect(result.text).toContain("Stopped.");
    });

    test("appends a user turn when messages end on an assistant turn", async () => {
        const { generate, seen } = scripted([{ text: "Updated answer." }]);

        const result = await runTextLoop({
            system: "s",
            messages: [
                { role: "user", content: "Hello" },
                { role: "assistant", content: "Earlier reply." },
            ],
            generate,
            resolveCandidates,
        });

        expect(result.text).toBe("Updated answer.");
        expect(seen[0]!.messages).toEqual([
            { role: "system", content: "s" },
            { role: "user", content: "Hello" },
            { role: "assistant", content: "Earlier reply." },
            { role: "user", content: "Continue." },
        ]);
    });

    test("preserves tool-call extra_content and reasoning_details across tool turns", async () => {
        const extra_content = { google: { thought_signature: "sig_123" } };
        const reasoning_details = [{ type: "reasoning.encrypted", data: "enc_abc" }];
        const { generate, seen } = scripted([
            {
                reasoning_details,
                tool_calls: [{ id: "c1", name: "remember", arguments: `{"note":"x"}`, extra_content }],
            },
            { text: "Done." },
        ]);

        const result = await runTextLoop({
            system: "s",
            messages: [{ role: "user", content: "Check tabs." }],
            tools: [remember],
            generate,
            resolveCandidates,
        });

        expect(result.text).toBe("Done.");
        expect(seen[1]!.messages[2]).toEqual({
            role: "assistant",
            content: null,
            reasoning_details,
            tool_calls: [{ id: "c1", name: "remember", arguments: `{"note":"x"}`, extra_content }],
        });
    });
});

test("78-turn digest workload stays within the unattended budget and keeps source references", async () => {
    const search = "tavily_search__tavily_search";
    const source = "https://example.org/news";
    const edit = "computer_edit_file";
    const tools: HarnessTool[] = [
        { ...glance, run: async ({ args }) => "Checked item " + args.at },
        { ...glance, name: search, run: async () => JSON.stringify({ results: [
            { title: "First story", url: source, content: "A".repeat(15000) },
            { title: "Second story", url: source + "/2", content: "B".repeat(15000) },
        ] }) },
        { ...glance, name: edit, run: async () => "Edited digest.py (1 replacement)." },
        { ...glance, name: "unneeded", group: "other", description: "x".repeat(96000), deferred: true },
    ];
    const { generate, seen } = scripted(Array.from({ length: 77 }, (_, i) => ({
        tool_calls: [{ id: String(i), name: i < 19 ? search : i < 46 ? edit : "glance", arguments: JSON.stringify({ at: String(i) }) }],
    })));
    const result = await runTextLoop({
        system: "s".repeat(27000), messages: [{ role: "user", content: "Check the sent folder before sending once." }],
        tools, unattended: true, context_budget: AppData.UnattendedContextTokens, max_prompt_tokens: AppData.UnattendedRunTokens,
        generate, resolveCandidates, summarize: async () => null,
    });
    expect(seen).toHaveLength(78);
    expect(result.usage.prompt_tokens!).toBeGreaterThan(0);
    expect(result.usage.prompt_tokens!).toBeLessThan(14_454_998 * 0.2);
    const final = JSON.stringify(seen.at(-1)!.messages);
    expect(final).toContain(source);
    expect(final).toContain("Batch the remaining changes");
    expect(final).toContain("before sending once");
});

test("reports a blocked tool immediately without a text-only retry in the same batch", async () => {
    let calls = 0;
    const tool: HarnessTool = {
        name: "generate_image",
        description: "Draw",
        schema: z.object({ references: z.array(z.string()).optional() }),
        run: async () => {
            calls++;
            throw new BlockedToolError("Reference generation failed.");
        },
    };
    const { generate, seen } = scripted([{ tool_calls: [
        { id: "a", name: tool.name, arguments: JSON.stringify({ references: ["[file:1280]"] }) },
        { id: "b", name: tool.name, arguments: "{}" },
    ] }]);
    const result = await runTextLoop({
        system: "Draw.", messages: [{ role: "user", content: "Use my reference." }],
        tools: [tool], generate, resolveCandidates,
    });
    expect(result.status).toBe("blocked");
    expect(result.text).toBe("Reference generation failed.");
    expect(result.messages.at(-1)).toMatchObject({ role: "tool", tool_call_id: "b" });
    expect(result.tool_uses).toEqual([{ name: tool.name, ok: false }]);
    expect(calls).toBe(1);
    expect(seen).toHaveLength(1);
});
