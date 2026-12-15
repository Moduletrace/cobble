import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";

/**
 * The summarizing model is optional: with none picked, or when it fails,
 * `summarizeText` returns null and the caller trims as it always did. The
 * provider, the picker and the usage recorder are mocked.
 */
let candidates: unknown[] = [];
let sent: string[] = [];
let answer = "Short summary.";
let fail = false;

const candidate = {
    key: "1:tiny",
    provider: { id: 1, kind: "custom" as const, name: "Test", base_url: "https://models.test/v1", api_key: "key" },
    model: { slug: "tiny", input_modalities: ["text"], output_modalities: ["text"], supports_tools: false },
    source: "pinned" as const,
};

mock.module("@/src/harness/resolve/resolve-harness-candidates", () => ({
    default: async () => candidates,
}));
mock.module("@/src/harness/resolve/grab-model-rest-ms", () => ({ default: async () => 1000 }));
mock.module("@/src/harness/providers/grab-harness-adapter", () => ({
    default: () => ({
        chat: async ({ messages }: { messages: Array<{ content: string }> }) => {
            sent.push(messages[0]!.content);
            if (fail) throw new Error("provider down");

            return { text: answer };
        },
    }),
}));
mock.module("@/src/functions/backend/db/harness/grab-harness-setting", () => ({
    default: async () => ({ harness: "summarize", fallback: true, enabled: true, options: {}, source: "default" }),
}));
mock.module("@/src/harness/usage/record-harness-usage", () => ({ default: async () => {} }));

const summarizeText = (await import("./summarize-text")).default;

beforeEach(() => {
    candidates = [candidate];
    sent = [];
    answer = "Short summary.";
    fail = false;
});

afterAll(() => {
    mock.restore();
});

const long = "line of output with /var/log/app.log and error 42\n".repeat(200);

describe("summarizeText", () => {
    test("returns the model's summary", async () => {
        expect(await summarizeText({ text: long })).toBe("Short summary.");
        expect(sent[0]).toContain("error 42");
    });

    test("no picked model means no summary and no call", async () => {
        candidates = [];

        expect(await summarizeText({ text: long })).toBeNull();
        expect(sent).toHaveLength(0);
    });

    test("a failing provider falls back to null", async () => {
        fail = true;

        expect(await summarizeText({ text: long })).toBeNull();
    });

    test("a summary no shorter than the text is refused", async () => {
        answer = long + "more";

        expect(await summarizeText({ text: long })).toBeNull();
    });

    test("secrets are masked before the text is sent and in the answer", async () => {
        answer = "Token is hunter2secret.";
        const result = await summarizeText({
            text: `${long}token=hunter2secret`,
            secrets: [{ key: "API_KEY", value: "hunter2secret" }],
        });

        expect(sent[0]).not.toContain("hunter2secret");
        expect(result).toBe("Token is [API_KEY].");
    });
});
