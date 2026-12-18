import { AppData } from "@/src/data/app-data";
import type { HarnessMessage } from "../types";
import { CharsPerToken, estimateTokens, messageTokens } from "./estimate-transcript-tokens";
import { TrimToShare } from "./fit-transcript-to-context";
import summarizeText from "./summarize-text";
import toolCallNames from "./tool-call-names";

type Params = {
    system: string;
    /**
     * The conversation after the system prompt. Changed in place.
     */
    transcript: HarnessMessage[];
    working_tokens: number;
    tools_chars?: number;
    /**
     * The newest messages, never touched (as in `fitTranscriptToContext`).
     */
    keep_last?: number;
    summarize?: typeof summarizeText;
    signal?: AbortSignal;
    bot_id?: number | string;
    workspace_id?: number | string | null;
};

/**
 * Before the mechanical trim, once the prompt is over the working context:
 * the oldest large tool results are condensed by the summarizing model
 * (Settings > Models) instead of being cut to their two ends, so the run
 * keeps what they found. Only enough of them to reach the same target the
 * trim aims for (`TrimToShare`), in one block like the trim, so the cached
 * prefix holds between cuts. Results already trimmed or summarized, the
 * newest turn and everything after the last user message are left alone.
 *
 * A result whose summary can't be written (no model picked, a failing
 * provider, a summary no shorter) is simply left for the trim, so with no
 * summarizing model this does nothing. Tool results were already redacted
 * when they entered the transcript.
 *
 * Returns how many results were replaced.
 */
export default async function summarizeOldToolResults({
    system,
    transcript,
    working_tokens,
    tools_chars = 0,
    keep_last = 4,
    summarize = summarizeText,
    signal,
    bot_id,
    workspace_id,
}: Params) {
    const base = estimateTokens({ text: system }) + Math.ceil(tools_chars / CharsPerToken);
    let total = base + transcript.reduce((sum, message) => sum + messageTokens({ message }), 0);

    if (total <= working_tokens) return 0;

    const target = Math.floor(working_tokens * TrimToShare);
    const last_user = transcript.reduce((last, message, index) => (message.role == "user" ? index : last), -1);
    const limit = Math.min(transcript.length - keep_last, last_user < 0 ? 0 : last_user);
    const names = toolCallNames({ transcript });
    const picked: number[] = [];

    for (let index = 0; index < limit && total > target && picked.length < AppData.SummarizeMaxPerPass; index++) {
        const message = transcript[index]!;

        if (message.role != "tool" || typeof message.content != "string") continue;
        if (message.content.length < AppData.SummarizeMinResultChars) continue;
        if (message.content.startsWith("[Condensed research.") || message.content.includes("[Trimmed:") || message.content.includes("[Summarized:")) continue;

        picked.push(index);
        // Assume the summary saves most of it; the real figure is counted below.
        total -= Math.floor(messageTokens({ message }) * (1 - AppData.SummarizeOutputShare));
    }

    if (!picked.length) return 0;

    const summaries = await Promise.all(
        picked.map((index) => {
            const message = transcript[index]!;
            const name = message.role == "tool" ? names.get(message.tool_call_id) : undefined;

            return summarize({
                text: message.content as string,
                focus: name ? `the output of the ${name} tool call` : undefined,
                signal,
                bot_id,
                workspace_id,
            });
        }),
    );

    let replaced = 0;

    picked.forEach((index, at) => {
        const summary = summaries[at];
        const message = transcript[index]!;

        if (!summary || message.role != "tool") return;

        const name = names.get(message.tool_call_id);
        const label = name ? `${name} output` : "tool output";

        transcript[index] = {
            ...message,
            content: `[Summarized: this ${label} was ${(message.content as string).length} characters, condensed by the summarizing model to fit the working context. Names, numbers and paths are kept; for anything else, narrow the call (a smaller range, a filter, one row) rather than repeating it.]\n\n${summary}`,
        };
        replaced++;
    });

    return replaced;
}
