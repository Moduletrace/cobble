type Params = {
    /**
     * A tool call's arguments as the model wrote them.
     */
    text: string;
};

/**
 * A tool call's arguments as a JSON object string, the only shape strict
 * providers accept on an assistant turn sent back to them. A model that
 * stops mid-call (an answer cut at its token limit) leaves arguments that
 * don't parse; the call already failed with a note saying so, but the turn
 * stays in the transcript, and OpenRouter then refused every later request
 * of the run with a 400 ("must be a valid JSON object string: EOF while
 * parsing"), benching every fallback model on the same transcript. What
 * the model wrote is kept, wrapped, so it still sees what it sent.
 */
export default function wireToolArguments({ text }: Params): string {
    if (!text.trim()) return "{}";

    try {
        const parsed = JSON.parse(text);

        if (parsed && typeof parsed == "object" && !Array.isArray(parsed)) return text;
    } catch {}

    return JSON.stringify({ invalid_arguments: text });
}
