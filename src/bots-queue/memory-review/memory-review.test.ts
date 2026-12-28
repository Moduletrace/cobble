import { describe, expect, test } from "bun:test";
import applyMemoryEdit from "./apply-memory-edit";
import memoryEditProblem from "./memory-edit-problem";
import type { MemoryEdit } from "./memory-review-schema";
import memoryReviewTranscript from "./memory-review-transcript";
import looksLikeCredential from "./looks-like-credential";
import parseMemoryReview from "./parse-memory-review";
import reviewConversationMemory from "./review-conversation-memory";
import splitQuietWindows from "./split-quiet-windows";
import type { MemoryReviewMessage } from "./types";
import undoMemoryEdit from "./undo-memory-edit";

const said: MemoryReviewMessage = { id: 1, author: "user", text: "No, the client is based in **Lagos**, not Accra." };
const bot: MemoryReviewMessage = { id: 2, author: "bot", text: "The user loves long reports with charts." };
const crew: MemoryReviewMessage = { id: 3, author: "user", text: "The site runs on port 4000 now.", from_ask_id: 9 };
const planned: MemoryReviewMessage = { id: 4, author: "user", text: "Always use metric units please.", plan_mode: 1 };
const messages = [said, bot, crew, planned];
const memories = { user: "- The client is based in Accra.\n- Likes short answers.", workspace: null, core: "- Cite sources.", can_write_core: false };

function add(fields: Partial<MemoryEdit> = {}): MemoryEdit {
    return { action: "add", scope: "user", text: "The client is in Lagos.", quote: "the client is based in Lagos", ...fields } as MemoryEdit;
}

describe("memoryEditProblem", () => {
    test("takes the user's words, whatever the markdown", () => {
        expect(memoryEditProblem({ edit: add(), messages, memories })).toBeNull();
    });

    test("refuses words the user didn't write", () => {
        for (const message of [bot, crew, planned]) {
            expect(memoryEditProblem({ edit: add({ quote: message.text! }), messages, memories })).toContain("didn't write");
        }
    });

    test("refuses a short quote, a known line and a missing workspace", () => {
        expect(memoryEditProblem({ edit: add({ quote: "Lagos" }), messages, memories })).toContain("too short");
        expect(memoryEditProblem({ edit: add({ text: "likes short answers." }), messages, memories })).toContain("already");
        expect(memoryEditProblem({ edit: add({ scope: "workspace" }), messages, memories })).toContain("no workspace");
    });

    test("changes core memory only from a crew manager's conversation, and repeats no other layer", () => {
        expect(memoryEditProblem({ edit: add({ scope: "core" }), messages, memories })).toContain("crew manager");
        expect(memoryEditProblem({ edit: add({ scope: "core" }), messages, memories: { ...memories, can_write_core: true } })).toBeNull();
        expect(memoryEditProblem({ edit: add({ text: "Cite sources." }), messages, memories })).toContain("already");
    });

    test("replaces only a line the memory has once", () => {
        const edit = { ...add(), action: "replace", old: "The client is in Kumasi." } as MemoryEdit;
        expect(memoryEditProblem({ edit, messages, memories })).toContain("exactly once");
    });
});

test("applyMemoryEdit leaves the rest as it was", () => {
    const edit = { ...add({ text: "Costs $& more" }), action: "replace", old: "The client is based in Accra." } as MemoryEdit;
    expect(applyMemoryEdit({ memory: memories.user, edit })).toBe("- Costs $& more\n- Likes short answers.");
    expect(applyMemoryEdit({ memory: "", edit: add() })).toBe("- The client is in Lagos.");
    expect(applyMemoryEdit({ memory: "- A\n", edit: add() })).toBe("- A\n- The client is in Lagos.");
});

test("parseMemoryReview tells nothing to keep from no answer", () => {
    expect(parseMemoryReview({ text: '```json\n{"edits": []}\n```' })).toEqual([]);
    expect(parseMemoryReview({ text: "Nothing new." })).toBeNull();
    expect(parseMemoryReview({ text: '{"edits": [{"action": "delete"}]}' })).toBeNull();
});

test("the transcript marks whose word each message is", () => {
    const text = memoryReviewTranscript({ messages, memories });
    expect(text).toContain("User: No, the client");
    expect(text).toContain("Assistant: The user loves");
    expect(text).toContain("Context: The site runs");
    expect(text).toContain("Context: Always use metric");
    expect(text).not.toContain("memory for this workspace");
});

test("splitQuietWindows cuts where the conversation went quiet", () => {
    const at = (minutes: number) => ({ created_at: 1_000_000 + minutes * 60_000 });
    expect(splitQuietWindows({ messages: [at(0), at(9), at(19), at(20)] }).map((window) => window.length)).toEqual([2, 2]);
    expect(splitQuietWindows({ messages: [] })).toEqual([]);
});

test("a review applies what passes and says why the rest didn't", async () => {
    const result = await reviewConversationMemory({
        messages,
        memories,
        bot_id: 1,
        generate: (async () => ({
            text: JSON.stringify({ edits: [add(), add(), add({ text: "Loves charts.", quote: bot.text! })] }),
        })) as never,
    });

    expect(result.accepted).toHaveLength(1);
    expect(result.refused.map(({ problem }) => problem)).toEqual(["the memory already says it", "the user didn't write the quote"]);
    expect(result.memories.user).toEndWith("- The client is in Lagos.");
    expect(memories.user).not.toContain("Lagos");
});

test("undoing an edit gives the memory back, and touches nothing else", () => {
    const replace = { ...add({ text: "- Costs $& more" }), action: "replace", old: "- The client is based in Accra." } as MemoryEdit;

    for (const edit of [add(), replace]) {
        expect(undoMemoryEdit({ memory: applyMemoryEdit({ memory: memories.user, edit }), edit })).toBe(memories.user);
        expect(undoMemoryEdit({ memory: "- Rewritten since.", edit })).toBeNull();
    }

    expect(undoMemoryEdit({ memory: "- The client is in Lagos. And Abuja.", edit: add() })).toBeNull();
});

test("a card answer is marked, since its options are the bot's words", () => {
    const text = memoryReviewTranscript({ messages: [{ id: 1, author: "user", text: "My answers (questions #4):\n- **Logo?** PNG" }], memories });
    expect(text).toContain("User's card answer: My answers");
});

test("a line with a credential is never saved", async () => {
    expect(looksLikeCredential({ text: "The admin password is hunter22" })).toBe(true);
    expect(looksLikeCredential({ text: "Deploys with ghp_abcdefghij0123456789" })).toBe(true);
    expect(looksLikeCredential({ text: "Prefers passwordless sign-in" })).toBe(false);

    const result = await reviewConversationMemory({
        messages,
        memories,
        bot_id: 1,
        redact: (text) => text.replaceAll("Lagos", "[CITY]"),
        generate: (async (params: { messages: { content: string }[] }) => {
            expect(params.messages[1]!.content).not.toContain("Lagos");
            return { text: JSON.stringify({ edits: [add()] }) };
        }) as never,
    });

    expect(result.accepted).toEqual([]);
    expect(result.refused[0]!.problem).toBe("it holds a secret");
});
