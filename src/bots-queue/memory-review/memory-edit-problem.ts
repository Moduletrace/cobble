import { AppData } from "@/src/data/app-data";
import { MemoryReviewData } from "@/src/data/memory-review-data";
import { normalise } from "@/src/utils/user-asked-quote";
import isUserWord from "./is-user-word";
import { MemoryScopes, type MemoryEdit } from "./memory-review-schema";
import type { MemoryReviewMessage, ReviewedMemories } from "./types";

type Params = {
    edit: MemoryEdit;
    messages: MemoryReviewMessage[];
    memories: ReviewedMemories;
};

/**
 * Why an edit a review proposed can't be saved, or null when it can. The
 * quote has to be in one message the user wrote: that is what keeps a web
 * page, a tool's output or the bot's own claim from becoming a memory.
 */
export default function memoryEditProblem({ edit, messages, memories }: Params): string | null {
    const memory = memories[edit.scope];

    if (memory === null) return "there is no workspace memory here";
    if (edit.scope == "core" && !memories.can_write_core) return "only a crew manager's conversation changes core memory";

    const quote = normalise({ text: edit.quote });

    if (quote.length < MemoryReviewData.QuoteMinChars) return "the quote is too short";

    const said = messages.some(
        (message) => isUserWord({ message }) && normalise({ text: message.text || "" }).includes(quote),
    );

    if (!said) return "the user didn't write the quote";

    /**
     * In any layer: a run reads them all.
     */
    const known = MemoryScopes.some((scope) =>
        normalise({ text: memories[scope] || "" }).includes(normalise({ text: edit.text })),
    );

    if (known) return "the memory already says it";

    if (edit.action == "replace" && memory.split(edit.old).length != 2) {
        return "the line to replace isn't in the memory exactly once";
    }

    const grown = memory.length + edit.text.length + 3 - (edit.action == "replace" ? edit.old.length : 0);

    return grown > AppData.PromptMaxLength ? "the memory is full" : null;
}
