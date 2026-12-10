import guessModelModalities from "../../catalog/guess-model-modalities";
import HarnessError from "../../harness-error";
import type { HarnessAdapter, HarnessCatalogModel } from "../../types";
import grabProviderPreset from "../grab-provider-preset";
import openRouterModelToCatalog, {
    type OpenRouterModel,
} from "../openrouter/openrouter-model-to-catalog";
import cloudflareAiRoot from "./cloudflare-ai-hosts";
import { isDashScopeHost } from "./dashscope-hosts";
import listCloudflareModels from "./list-cloudflare-models";
import listDashscopeModels from "./list-dashscope-models";
import providerRequest from "./provider-request";

/**
 * The provider's models. OpenRouter's list is complete (every output
 * modality, with capabilities and benchmarks); other providers list ids,
 * and capabilities are guessed from them. A local provider's models are
 * all free.
 */
const listModels: HarnessAdapter["listModels"] = async ({
    provider,
    signal,
}) => {
    const preset = grabProviderPreset({ kind: provider.kind });
    const is_openrouter = preset.catalog == "openrouter";
    const cloudflare_root = cloudflareAiRoot({ base_url: provider.base_url });

    /**
     * Cloudflare's `/ai/v1` has no `/models`; its list is `ai/models/search`.
     */
    if (cloudflare_root) {
        const models = await listCloudflareModels({ provider, root: cloudflare_root, signal });

        if (models.length === 0) {
            throw new HarnessError({
                message: `${provider.name || preset.title} returned an empty model list.`,
                retryable: true,
            });
        }

        return models;
    }

    const res = await providerRequest({
        provider,
        path: is_openrouter ? "/models?output_modalities=all" : "/models",
        method: "GET",
        signal,
    });

    const json = await res.json().catch(() => null);

    /**
     * An unreadable list is a failed sync, not an empty catalog: keeping
     * the models already known beats marking them all unavailable.
     */
    if (json === null) {
        throw new HarnessError({
            message: `${provider.name || preset.title} returned an unreadable model list.`,
            retryable: true,
        });
    }

    const items: any[] = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.models)
          ? json.models
          : [];

    /**
     * An empty list is a failed sync too, not an empty catalog: a provider
     * that answers 200 with `{}` or `data: []` must not mark every known
     * model unavailable (M1). Keeping what is known beats wiping it.
     */
    if (items.length === 0) {
        throw new HarnessError({
            message: `${provider.name || preset.title} returned an empty model list.`,
            retryable: true,
        });
    }

    if (is_openrouter) {
        return items
            .filter((item) => typeof item?.id == "string")
            .map((item: OpenRouterModel) =>
                openRouterModelToCatalog({ model: item }),
            );
    }

    /**
     * DashScope hosts also serve a native model list saying what each
     * model takes and makes (and whether it calls tools), which the
     * compatible `/models` ids alone can't. It only enriches: the ids
     * stay the source of truth for what this key can call, a model
     * missing from the native list keeps its slug guess, and a host
     * that doesn't serve it (Token Plan) changes nothing.
     */
    const dashscope = isDashScopeHost({ base_url: provider.base_url })
        ? await listDashscopeModels({ provider, free: preset.local, signal })
        : null;

    const compatibleSlugs = items
        .map((item) => (typeof item == "string" ? item : item?.id))
        .filter((slug): slug is string => typeof slug == "string" && !!slug);

    /**
     * DashScope's native list is the source of truth for what each model
     * takes and makes; the compatible `/models` only lists ids. A model
     * the host serves natively but the compatible route doesn't list still
     * gets synced (Token Plan's compatible routes list few models while its
     * native catalog is much bigger), so add the native-only slugs too.
     */
    const allSlugs = [
        ...compatibleSlugs,
        ...(dashscope
            ? [...dashscope.keys()].filter((slug) => !compatibleSlugs.includes(slug))
            : []),
    ];

    return allSlugs.map(
        (slug): HarnessCatalogModel =>
            dashscope?.get(slug) || {
                slug,
                name: slug,
                free: preset.local,
                ...guessModelModalities({ slug }),
            },
    );
};

export default listModels;
