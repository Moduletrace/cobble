import { AppData } from "@/src/data/app-data";
import { SummarizeTextPrompt } from "@/src/data/harness-prompts";
import type { HarnessWireParams } from "@/src/dict/harness-parameter-dict";
import redactSecrets from "@/src/utils/redact-secrets";
import grabHarnessAdapter from "../providers/grab-harness-adapter";
import resolveHarnessCandidates from "../resolve/resolve-harness-candidates";
import withCandidates from "../resolve/with-candidates";
import type { HarnessMessage, HarnessUsage } from "../types";
import buildUsageCall from "../usage/build-usage-call";
import flattenSentParams from "../usage/flatten-sent-params";
import recordHarnessUsage from "../usage/record-harness-usage";
import grabChatParams from "./grab-chat-params";

type Params = {
    text: string;
    /**
     * What the reader needs from the text (the call that produced it, or
     * the task), added to the standard prompt.
     */
    focus?: string;
    /**
     * Secret values to mask in the text before it leaves for another
     * provider and in what comes back.
     */
    secrets?: { key: string; value: string }[];
    signal?: AbortSignal;
    bot_id?: number | string;
    workspace_id?: number | string | null;
};

/**
 * Condenses `text` with the summarizing harness (Settings > Models). Returns
 * `null` whenever it can't or shouldn't: no model is picked (the harness is
 * never automatic), it is turned off, every candidate failed, or the answer
 * is empty or no shorter than the text. The caller then keeps today's
 * behaviour (trimming to the start and end); a summary is never required.
 */
export default async function summarizeText({
    text,
    focus,
    secrets = [],
    signal,
    bot_id,
    workspace_id,
}: Params): Promise<string | null> {
    if (!text.trim()) return null;

    try {
        const candidates = await resolveHarnessCandidates({
            harness: "summarize",
            bot_id,
            workspace_id,
        });

        /**
         * Only a model somebody picked summarizes: the automatic free picks
         * are never used for a harness that is not automatic.
         */
        if (!candidates.length) return null;

        const saved_params = await grabChatParams({
            harness: "summarize",
            bot_id,
            workspace_id,
        });

        const input = redactSecrets({ text: capInput({ text }), secrets });
        const max_tokens = Math.max(
            AppData.SummarizeOutputMinTokens,
            Math.floor((text.length / 3) * AppData.SummarizeOutputShare),
        );

        const messages: HarnessMessage[] = [
            {
                role: "user",
                content: `${SummarizeTextPrompt}${focus ? `\n\nWhat matters most: ${focus}` : ""}\n\nAt most about ${max_tokens} tokens.\n\n<text>\n${input}\n</text>`,
            },
        ];

        const { result } = await withCandidates<{
            text: string;
            usage?: HarnessUsage;
            sent_params: HarnessWireParams;
        }>({
            harness: "summarize",
            candidates,
            on_success: async ({ candidate, result: answer, failed, resting }): Promise<void> =>
                await recordHarnessUsage({
                    context: { messages },
                    call: buildUsageCall({
                        harness: "summarize",
                        candidate,
                        usage: answer.usage,
                        failed,
                        resting,
                        settings: {
                            settings_source: saved_params.source,
                            params: flattenSentParams({ params: answer.sent_params }),
                        },
                    }),
                }),
            run: async (candidate) => {
                const sent_params = saved_params.paramsFor(candidate.model);
                const answer = await grabHarnessAdapter({
                    kind: candidate.provider.kind,
                }).chat({
                    candidate,
                    messages,
                    max_tokens,
                    params: sent_params,
                    signal: signal || new AbortController().signal,
                });

                return { text: answer.text?.trim() || "", usage: answer.usage, sent_params };
            },
        });

        const summary = redactSecrets({ text: result.text, secrets }).trim();

        return summary && summary.length < text.length ? summary : null;
    } catch {
        return null;
    }
}

/**
 * Cuts the middle of text past `AppData.SummarizeMaxInputChars`, keeping
 * both ends.
 */
function capInput({ text }: { text: string }) {
    const max = AppData.SummarizeMaxInputChars;

    if (text.length <= max) return text;

    const half = Math.floor(max / 2);

    return `${text.slice(0, half)}\n\n[... ${text.length - max} characters left out ...]\n\n${text.slice(-half)}`;
}
