import type { MemoryEdit } from "./memory-review-schema";

/**
 * The memory with one edit taken back, or null when its line isn't there
 * exactly once any more (rewritten or removed since), so an undo never
 * touches anything else.
 */
export default function undoMemoryEdit({ memory, edit }: { memory: string; edit: MemoryEdit }): string | null {
    if (edit.action == "replace") {
        return memory.split(edit.text).length == 2 ? memory.replace(edit.text, () => edit.old) : null;
    }

    const line = /^[-*] /.test(edit.text) ? edit.text : `- ${edit.text}`;
    const lines = memory.split("\n");
    const kept = lines.filter((item) => item.trimEnd() != line);

    return lines.length - kept.length == 1 ? kept.join("\n") : null;
}
