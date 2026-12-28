import { MemoryReviewPrompt } from "@/src/data/harness-prompts";
import generateText from "@/src/harness/text/generate-text";
import applyMemoryEdit from "./apply-memory-edit";
import looksLikeCredential from "./looks-like-credential";
import memoryEditProblem from "./memory-edit-problem";
import type { MemoryEdit } from "./memory-review-schema";
import memoryReviewTranscript from "./memory-review-transcript";
import parseMemoryReview from "./parse-memory-review";
import type { MemoryReviewMessage, ReviewedMemories } from "./types";

type Params = {
    messages: MemoryReviewMessage[];
    memories: ReviewedMemories;
    bot_id: number | string;
    workspace_id?: number | string | null;
    signal?: AbortSignal;
    /**
     * Masks the secrets that reach this conversation, before the model
     * reads it and in what it answers.
     */
    redact?: (text: string) => string;
    /**
     * Test seam.
     */
    generate?: typeof generateText;
};

export type MemoryReviewResult = {
    accepted: MemoryEdit[];
    refused: { edit: MemoryEdit; problem: string }[];
    /**
     * The memories with every accepted edit made.
     */
    memories: ReviewedMemories;
    /**
     * The answer as written when it couldn't be read as a review.
     */
    unread?: string;
    usage?: Awaited<ReturnType<typeof generateText>>["usage"];
};

/**
 * Reads a quiet conversation for what the user said that is worth
 * remembering: one model turn with no tools. It saves nothing; the caller
 * decides what to do with the memories it returns.
 */
export default async function reviewConversationMemory({
    messages,
    memories,
    bot_id,
    workspace_id,
    signal,
    redact = (text) => text,
    generate = generateText,
}: Params): Promise<MemoryReviewResult> {
    const answer = await generate({
        messages: [
            { role: "system", content: MemoryReviewPrompt },
            { role: "user", content: redact(memoryReviewTranscript({ messages, memories })) },
        ],
        bot_id,
        workspace_id,
        signal,
    });

    const result: MemoryReviewResult = {
        accepted: [],
        refused: [],
        memories: { ...memories },
        usage: answer.usage,
    };
    const edits = parseMemoryReview({ text: answer.text });

    if (!edits) return { ...result, unread: answer.text || "(empty answer)" };

    for (const edit of edits) {
        const problem =
            redact(edit.text) != edit.text || looksLikeCredential({ text: edit.text })
                ? "it holds a secret"
                : memoryEditProblem({ edit, messages, memories: result.memories });

        if (problem) {
            result.refused.push({ edit, problem });
            continue;
        }

        result.accepted.push(edit);
        result.memories[edit.scope] = applyMemoryEdit({ memory: result.memories[edit.scope] || "", edit });
    }

    return result;
}
