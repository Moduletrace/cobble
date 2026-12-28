import { MemoryReviewSchema, type MemoryEdit } from "./memory-review-schema";

/**
 * Reads the edits a memory review answered with, the object cut out of any
 * fence or sentence around it. Null when it isn't a review, which is not
 * the same as an empty list: that one says there was nothing to keep.
 */
export default function parseMemoryReview({ text }: { text?: string | null }): MemoryEdit[] | null {
    if (!text) return null;

    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");

    if (start < 0 || end <= start) return null;

    try {
        const parsed = MemoryReviewSchema.safeParse(JSON.parse(text.slice(start, end + 1)));

        return parsed.success ? parsed.data.edits : null;
    } catch {
        return null;
    }
}
