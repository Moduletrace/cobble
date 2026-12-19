import guessModelModalities from "../../catalog/guess-model-modalities";
import type { HarnessCatalogModel } from "../../types";
import isCloudflareMultipartImageModel from "./cloudflare-multipart-image-model";

/**
 * One row of Cloudflare's `ai/models/search`.
 */
export type CloudflareModel = {
    name?: string;
    description?: string;
    task?: { name?: string } | null;
    properties?: { property_id?: string; value?: unknown }[] | null;
};

type Modalities = Pick<HarnessCatalogModel, "input_modalities" | "output_modalities">;

/**
 * What each Cloudflare task takes and makes. Tasks the harnesses have no
 * use for (classification, translation, detection) are left out.
 */
const TaskModalities: Record<string, Modalities> = {
    "text generation": { input_modalities: ["text"], output_modalities: ["text"] },
    "image-to-text": { input_modalities: ["text", "image"], output_modalities: ["text"] },
    "text embeddings": { input_modalities: ["text"], output_modalities: ["embeddings"] },
    "text-to-video": { input_modalities: ["text"], output_modalities: ["video"] },
    "image-to-video": { input_modalities: ["text", "image"], output_modalities: ["video"] },
    "video-to-video": { input_modalities: ["text", "video"], output_modalities: ["video"] },
    "text-to-image": { input_modalities: ["text"], output_modalities: ["image"] },
    "automatic speech recognition": { input_modalities: ["audio"], output_modalities: ["transcription"] },
    "text-to-speech": { input_modalities: ["text"], output_modalities: ["speech"] },
};

function property({ model, id }: { model: CloudflareModel; id: string }) {
    return model.properties?.find((entry) => entry?.property_id == id)?.value;
}

function truthy(value: unknown) {
    return value === true || value === "true";
}

/**
 * A Cloudflare model as the catalog keeps it, or null for a task no harness
 * calls. The task decides the modalities (the id alone misreads many
 * `@cf/...` names); a chat model calls tools only when Cloudflare says it
 * does function calling, and reads images when the id says so. An image
 * model takes reference images only when it is one of the multipart FLUX.2
 * models, so a reference call never goes to one that would drop them.
 */
export default function cloudflareModelToCatalog({
    model,
}: {
    model: CloudflareModel;
}): HarnessCatalogModel | null {
    const slug = typeof model.name == "string" ? model.name.trim() : "";

    if (!slug) return null;

    const modalities = TaskModalities[(model.task?.name || "").toLowerCase()];

    if (!modalities) return null;

    const is_chat = modalities.output_modalities.includes("text");
    const context = Number(property({ model, id: "context_window" }));
    const reads_images = is_chat
        ? guessModelModalities({ slug }).input_modalities.includes("image")
        : modalities.output_modalities.includes("image") &&
          isCloudflareMultipartImageModel({ slug });
    const input_modalities = reads_images ? ["text", "image"] : modalities.input_modalities;

    return {
        slug,
        name: slug,
        free: false,
        input_modalities,
        output_modalities: modalities.output_modalities,
        supports_tools: is_chat && truthy(property({ model, id: "function_calling" })),
        ...(Number.isFinite(context) && context > 0 ? { context_length: context } : {}),
    };
}
