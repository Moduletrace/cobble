import type { MemoryEdit } from "./memory-review-schema";

/**
 * The memory with one checked edit made (`memoryEditProblem`): everything
 * it doesn't name stays exactly as it was.
 */
export default function applyMemoryEdit({ memory, edit }: { memory: string; edit: MemoryEdit }) {
    /**
     * A function, so a `$&` in the text is not read as a pattern.
     */
    if (edit.action == "replace") return memory.replace(edit.old, () => edit.text);

    const line = /^[-*] /.test(edit.text) ? edit.text : `- ${edit.text}`;
    const before = memory.trimEnd();

    return before ? `${before}\n${line}` : line;
}
