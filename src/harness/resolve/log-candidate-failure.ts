import logEvent from "@/src/functions/backend/logger";
import { UnlimitedLimit } from "@/src/utils/run-limit";
import type HarnessError from "../harness-error";
import type { HarnessCandidate } from "../types";

type Params = {
    harness: string;
    candidate: HarnessCandidate;
    error: HarnessError;
    /**
     * Unix ms it may be tried again, if it rests.
     */
    rests_until?: number;
    /**
     * The model rests until the run limits change (or the app restarts):
     * `harness_model_rest_seconds` is unlimited.
     */
    forever?: boolean;
};

/**
 * Writes a model's failure to the activity log: which model, what the
 * provider said and how long it rests, so a switch to a fallback can be
 * explained afterwards. Once per failure, and a resting model isn't tried,
 * so an outage logs at most once per rest per model. Never throws.
 */
export default async function logCandidateFailure({ harness, candidate, error, rests_until, forever }: Params) {
    const provider = candidate.provider.name || candidate.provider.kind;
    const rest = forever
        ? " It stays benched until the run limits change or the app restarts."
        : rests_until
          ? ` It rests for ${Math.max(1, Math.round((rests_until - Date.now()) / 1000))} seconds.`
          : "";

    try {
        await logEvent({
            title: "Model failed",
            category: "llm",
            plain_text: `${candidate.model.slug} on ${provider} failed a ${harness} call (${candidate.source} pick): ${error.message.replace(/\.$/, "")}.${rest}`,
            details: [
                { label: "Model", value: candidate.model.slug },
                { label: "Provider", value: provider },
                { label: "Pick", value: candidate.source },
                { label: "Status", value: error.status ?? "none" },
            ],
            metadata: {
                harness,
                candidate_key: candidate.key,
                source: candidate.source,
                code: error.code,
                status: error.status,
                retryable: error.retryable,
                provider_wide: error.provider_wide,
                rests_until: forever ? UnlimitedLimit : rests_until,
                rest_forever: forever || undefined,
            },
        });
    } catch {}
}
