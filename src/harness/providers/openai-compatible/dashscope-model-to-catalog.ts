import guessModelModalities from "../../catalog/guess-model-modalities";
import type { HarnessCatalogModel } from "../../types";

/**
 * One row of DashScope's `GET /api/v1/models` (`output.models[]`), the
 * fields the harness reads. Its `inference_metadata` says what the model
 * takes and makes; its `capabilities` say how it is called.
 */
export type DashScopeModel = {
    model?: string;
    name?: string;
    capabilities?: string[] | null;
    features?: string[] | null;
    inference_metadata?: {
        request_modality?: string[] | null;
        response_modality?: string[] | null;
    } | null;
    model_info?: {
        context_window?: number | null;
        max_output_tokens?: number | null;
    } | null;
};

type Params = {
    model: DashScopeModel;
    /**
     * Whether the provider's own models are free (a local provider).
     */
    free?: boolean;
};

/**
 * DashScope's modality words, as the harness keeps them. `file` rides
 * along with images and video in other catalogs but says nothing on its
 * own here, so it is dropped.
 */
const ModalityWords = new Set(["text", "image", "audio", "video"]);

/**
 * A modality list as the harness keeps it, or null when DashScope says
 * nothing usable (absent, empty or only words we drop), so the caller can
 * fall back to the slug guess.
 */
function modalities({ values }: { values?: string[] | null }): string[] | null {
    if (!Array.isArray(values)) return null;

    const kept = values
        .filter((value): value is string => typeof value == "string")
        .map((value) => value.trim().toLowerCase())
        .filter((value) => ModalityWords.has(value));

    return kept.length ? [...new Set(kept)] : null;
}

/**
 * One DashScope model as the catalog keeps it, or null when it has no id.
 * The provider's declared modalities win; a side it doesn't declare (or
 * declares empty, as its embedding models do) falls back to the slug
 * guess, so an embedding model is never read as a chat model saying
 * nothing. Tools follow the provider's `function-calling` feature for
 * text models; an output `audio` is speech, and DashScope's chat models
 * answer text, so only speech and transcription leave the text lane.
 * `TR`/`ME` are its embedding capabilities: they make vectors, whatever
 * the modality words say. A voice-enrollment model makes neither speech
 * nor text anyone calls, so it stays off every harness.
 */
export default function dashscopeModelToCatalog({
    model,
    free = false,
}: Params): HarnessCatalogModel | null {
    const slug = typeof model.model == "string" ? model.model.trim() : "";

    if (!slug) return null;

    const guessed = guessModelModalities({ slug });
    const meta = model.inference_metadata || {};
    const capabilities = Array.isArray(model.capabilities) ? model.capabilities : [];
    const is_embedding =
        capabilities.includes("TR") || capabilities.includes("ME");

    let input_modalities =
        modalities({ values: meta.request_modality }) || guessed.input_modalities;
    let output_modalities =
        modalities({ values: meta.response_modality }) || guessed.output_modalities;

    if (is_embedding) {
        output_modalities = ["embeddings"];
    } else if (
        capabilities.includes("ASR") ||
        capabilities.includes("Realtime-ASR")
    ) {
        output_modalities = ["transcription"];
    } else if (
        output_modalities.includes("audio") &&
        !output_modalities.includes("text")
    ) {
        output_modalities = ["speech"];
        input_modalities = input_modalities.includes("text")
            ? ["text"]
            : guessModelModalities({ slug }).input_modalities;
    }

    const is_text = output_modalities.includes("text") && !is_embedding;
    const features = Array.isArray(model.features) ? model.features : [];
    const context_window = model.model_info?.context_window;
    const max_output_tokens = model.model_info?.max_output_tokens;

    return {
        slug,
        name: model.name || slug,
        free,
        input_modalities,
        output_modalities,
        supports_tools:
            is_text && features.includes("function-calling"),
        ...(typeof context_window == "number" && context_window > 0
            ? { context_length: context_window }
            : {}),
        ...(typeof max_output_tokens == "number" && max_output_tokens > 0
            ? { max_output_tokens }
            : {}),
    };
}
