type Params = {
    text: string;
    max_chars: number;
};

/**
 * The end of a process's output as a markdown code block, from the start of
 * a line, in a fence nothing inside it can close.
 */
export default function tailFence({ text, max_chars }: Params) {
    const cut = text.length > max_chars ? text.slice(-max_chars).replace(/^[^\n]*\n(?=[\s\S])/, "") : text;
    const longest = Math.max(0, ...(cut.match(/`+/g) || []).map((run) => run.length));
    const fence = "`".repeat(Math.max(3, longest + 1));

    return `${fence}text\n${cut}\n${fence}`;
}
