import AppError from "@/src/utils/app-error";

/**
 * A command line split into its words the way a POSIX shell would for a
 * plain command: whitespace separates, single quotes keep everything, double
 * quotes keep everything but a backslash before `"`, `\`, `$` or `` ` ``,
 * and a backslash outside quotes keeps the next character. No variables,
 * globs or operators: what a container's `Cmd` takes. Throws for an
 * unclosed quote.
 */
export default function shellSplit({ text }: { text: string }): string[] {
    const words: string[] = [];
    let word = "";
    let started = false;
    let quote: "'" | '"' | null = null;

    for (let index = 0; index < text.length; index++) {
        const char = text[index]!;

        if (quote == "'") {
            if (char == "'") quote = null;
            else word += char;
            continue;
        }

        if (quote == '"') {
            if (char == '"') quote = null;
            else if (char == "\\" && /["\\$`]/.test(text[index + 1] || "")) word += text[++index];
            else word += char;
            continue;
        }

        if (/\s/.test(char)) {
            if (started) words.push(word);
            word = "";
            started = false;
            continue;
        }

        started = true;

        if (char == "'" || char == '"') quote = char;
        else if (char == "\\" && index + 1 < text.length) word += text[++index];
        else word += char;
    }

    if (quote) throw new AppError(`The command has an unclosed ${quote} quote.`);

    if (started) words.push(word);

    return words;
}
