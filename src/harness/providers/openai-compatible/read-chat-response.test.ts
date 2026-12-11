import { describe, expect, test } from "bun:test";
import HarnessError from "../../harness-error";
import readChatResponse from "./read-chat-response";

const read = (json: unknown) =>
    readChatResponse({ json, provider_name: "OpenRouter" });

describe("readChatResponse", () => {
    test("reads text, tool calls and usage", () => {
        expect(
            read({
                choices: [
                    {
                        finish_reason: "tool_calls",
                        message: {
                            content: "Checking.",
                            tool_calls: [
                                {
                                    id: "a1",
                                    type: "function",
                                    function: {
                                        name: "update_memory",
                                        arguments: `{"memory":"x"}`,
                                    },
                                },
                                {
                                    function: {
                                        name: "noop",
                                        arguments: { a: 1 },
                                    },
                                },
                                { function: {} },
                            ],
                        },
                    },
                ],
                usage: { prompt_tokens: 10, completion_tokens: 2, cost: 0 },
            }),
        ).toEqual({
            text: "Checking.",
            reasoning: null,
            tool_calls: [
                {
                    id: "a1",
                    name: "update_memory",
                    arguments: `{"memory":"x"}`,
                },
                { id: "call_1", name: "noop", arguments: `{"a":1}` },
            ],
            finish_reason: "tool_calls",
            usage: { prompt_tokens: 10, completion_tokens: 2, cost: 0 },
        });
    });

    test("reads the cached prompt tokens, in either spelling", () => {
        const answer = (usage: Record<string, unknown>) =>
            read({ choices: [{ message: { content: "Hi." } }], usage: { prompt_tokens: 100, completion_tokens: 2, ...usage } }).usage;

        expect(answer({ prompt_tokens_details: { cached_tokens: 80 } })?.cached_tokens).toBe(80);
        expect(answer({ prompt_cache_hit_tokens: 60 })?.cached_tokens).toBe(60);
        expect(answer({})?.cached_tokens).toBe(undefined);
    });

    test("joins content parts and treats empty text as none", () => {
        expect(
            read({
                choices: [
                    {
                        message: {
                            content: [
                                { type: "text", text: "a" },
                                { type: "text", text: "b" },
                            ],
                        },
                    },
                ],
            }).text,
        ).toBe("ab");
        expect(read({ choices: [{ message: { content: "" } }] }).text).toBe(
            null,
        );
    });

    test("throws on an error body or no choices", () => {
        expect(() =>
            read({ error: { message: "Upstream down", code: 502 } }),
        ).toThrow(HarnessError);
        expect(() => read({ choices: [] })).toThrow("returned no answer");

        try {
            read({ error: { message: "bad", code: 400 } });
        } catch (error: any) {
            expect(error.retryable).toBe(false);
        }
    });

    test("preserves tool-call extra_content and message reasoning_details", () => {
        const extra_content = { google: { thought_signature: "sig_123" } };
        const reasoning_details = [{ type: "reasoning.encrypted", data: "enc_abc" }];

        expect(
            read({
                choices: [
                    {
                        finish_reason: "tool_calls",
                        message: {
                            content: null,
                            reasoning_details,
                            tool_calls: [
                                {
                                    id: "c1",
                                    type: "function",
                                    function: { name: "browser_tabs", arguments: "{}" },
                                    extra_content,
                                },
                            ],
                        },
                    },
                ],
            }),
        ).toEqual({
            text: null,
            reasoning: null,
            reasoning_details,
            tool_calls: [
                {
                    id: "c1",
                    name: "browser_tabs",
                    arguments: "{}",
                    extra_content,
                },
            ],
            finish_reason: "tool_calls",
            usage: undefined,
        });
    });
});
