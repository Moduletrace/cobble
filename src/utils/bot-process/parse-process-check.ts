export type ProcessCheck = {
    /**
     * `gone`: not running and no exit code, so the computer restarted or
     * something killed it.
     */
    state: "running" | "exited" | "gone";
    exit_code: number | null;
    output: string;
};

/**
 * What `checkProcessShell` printed, or null when it isn't that (the shell
 * itself failed), which says nothing about the process. A line a progress
 * bar kept rewriting (`\r`) reads as it last stood.
 */
export default function parseProcessCheck({ text }: { text: string }): ProcessCheck | null {
    const matched = text.match(/^COBBLE_PROCESS_STATE (running|exited|gone) (\S+)(?:\n|$)/m);

    if (!matched) return null;

    const code = Number.parseInt(matched[2]!, 10);
    const output = text
        .slice(matched.index! + matched[0].length)
        .split("\n")
        .map((line) => line.replace(/\r+$/, "").split("\r").pop())
        .join("\n")
        .trim();

    return {
        state: matched[1] as ProcessCheck["state"],
        exit_code: Number.isNaN(code) ? null : code,
        output,
    };
}
