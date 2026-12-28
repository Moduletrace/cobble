import { MemoryReviewData } from "@/src/data/memory-review-data";
import type { MemoryReviewMessage } from "./types";

/**
 * Cuts a session's messages (oldest first) where it went quiet for
 * `MemoryReviewData.QuietMs`: each part is what one review reads.
 */
export default function splitQuietWindows<T extends Pick<MemoryReviewMessage, "created_at">>({
    messages,
}: {
    messages: T[];
}): T[][] {
    const windows: T[][] = [];

    for (const [index, message] of messages.entries()) {
        const gap = Number(message.created_at || 0) - Number(messages[index - 1]?.created_at || 0);

        if (!index || gap >= MemoryReviewData.QuietMs) windows.push([]);

        windows[windows.length - 1]!.push(message);
    }

    return windows;
}
