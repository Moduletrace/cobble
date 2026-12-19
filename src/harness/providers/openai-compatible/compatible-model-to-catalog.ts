import guessModelModalities from "../../catalog/guess-model-modalities";
import type { HarnessCatalogModel } from "../../types";

type Modalities = { input_modalities?: unknown; output_modalities?: unknown };

export type CompatibleModel = Modalities & {
    id?: string;
    name?: string;
    architecture?: Modalities;
    modalities?: { input?: unknown; output?: unknown };
    type?: string;
    supports_tools?: boolean;
    supported_parameters?: unknown;
    tags?: unknown;
    context_window?: number;
    context_length?: number;
    max_tokens?: number;
};

function words(value: unknown) {
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((word): word is string => typeof word === "string")
        .map((word) => word.trim().toLowerCase()).filter(Boolean))];
}

// Gateways can describe transcription as text output and embeddings as
// text-to-text. Their task is more specific than the wire format.
const tasks = new Map([
    ["embedding", "embeddings"], ["embeddings", "embeddings"],
    ["transcription", "transcription"], ["speech", "speech"],
    ["evaluation", "evaluation"], ["reranking", "reranking"],
    ["extraction", "extraction"], ["realtime", "realtime"],
]);

export default function compatibleModelToCatalog({
    model, slug, free,
}: {
    model: CompatibleModel;
    slug: string;
    free: boolean;
}): HarnessCatalogModel {
    const guess = guessModelModalities({ slug });
    const inputs = words(model.input_modalities ?? model.architecture?.input_modalities ?? model.modalities?.input);
    const outputs = words(model.output_modalities ?? model.architecture?.output_modalities ?? model.modalities?.output);
    const type = typeof model.type === "string" ? model.type.toLowerCase() : "";
    const task = tasks.get(type);
    const output_modalities = task ? [task]
        : outputs.length ? outputs
        : type === "language" ? ["text"]
        : type === "image" || type === "video" ? [type]
        : guess.output_modalities;
    const tools = typeof model.supports_tools === "boolean" ? model.supports_tools
        : Array.isArray(model.supported_parameters) ? words(model.supported_parameters).includes("tools")
        : type === "language" && Array.isArray(model.tags) ? words(model.tags).includes("tool-use")
        : true;
    const context = model.context_length ?? model.context_window;

    return {
        slug,
        name: typeof model.name === "string" && model.name.trim() || slug,
        free,
        input_modalities: inputs.length ? inputs : guess.input_modalities,
        output_modalities,
        supports_tools: output_modalities.includes("text") && tools,
        ...(typeof context === "number" && context > 0 ? { context_length: context } : {}),
        ...(typeof model.max_tokens === "number" && model.max_tokens > 0
            ? { max_output_tokens: model.max_tokens } : {}),
    };
}
