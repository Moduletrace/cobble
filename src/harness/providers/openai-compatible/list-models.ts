import compatibleModelToCatalog, { type CompatibleModel } from "./compatible-model-to-catalog";
import HarnessError from "../../harness-error";
import type { HarnessAdapter, HarnessCatalogModel } from "../../types";
import grabProviderPreset from "../grab-provider-preset";
import openRouterModelToCatalog, {
    type OpenRouterModel,
} from "../openrouter/openrouter-model-to-catalog";
import cloudflareAiRoot from "./cloudflare-ai-hosts";
import { isDashScopeHost, dashScopeOrigin } from "./dashscope-hosts";
import listCloudflareModels from "./list-cloudflare-models";
import listDashscopeModels from "./list-dashscope-models";
import providerRequest from "./provider-request";

const MaxPages = 30;

// The Singapore Token Plan compatible list omits these native video IDs.
// https://www.alibabacloud.com/help/en/model-studio/token-plan-video-generation
const HappyHorseModels = ["happyhorse-1.1-t2v", "happyhorse-1.1-i2v", "happyhorse-1.1-r2v"];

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

    const models = new Map<string, HarnessCatalogModel>();
    const path = is_openrouter ? "/models?output_modalities=all" : "/models";
    const seen = new Set<string>();
    let cursor = "";

    // Never publish a partial catalog. Sync marks every missing id unavailable.
    while (true) {
        const res = await providerRequest({
            provider,
            path: cursor ? path + (is_openrouter ? "&" : "?") + cursor : path,
            method: "GET",
            signal,
        });
        const json = await res.json().catch(() => null);
        const items: (CompatibleModel | string)[] = Array.isArray(json?.data)
            ? json.data : Array.isArray(json?.models) ? json.models : [];
        let last = "";
        for (const item of items) {
            const row = typeof item === "string" ? { id: item } : item;
            if (typeof row?.id !== "string" || !row.id.trim()) continue;
            last = row.id.trim();
            models.set(last, is_openrouter
                ? openRouterModelToCatalog({ model: { ...row, id: last } as OpenRouterModel })
                : compatibleModelToCatalog({ model: row, slug: last, free: preset.local }));
        }
        if (!last) {
            throw new HarnessError({
                message: `${provider.name || preset.title} returned an ${json == null ? "unreadable" : "empty"} model list.`,
                retryable: true,
            });
        }
        if (typeof json.nextPageToken === "string" && json.nextPageToken) {
            cursor = "pageToken=" + encodeURIComponent(json.nextPageToken);
        } else if (json.has_more === true) {
            cursor = "after=" + encodeURIComponent(json.last_id || last);
        } else break;

        if (seen.has(cursor) || seen.size >= MaxPages - 1) {
            throw new HarnessError({
                message: `${provider.name || preset.title} returned an incomplete model list.`,
                retryable: true,
            });
        }
        seen.add(cursor);
    }

    if (!is_openrouter && isDashScopeHost({ base_url: provider.base_url })) {
        const native = await listDashscopeModels({ provider, free: preset.local, signal });
        if (native) {
            for (const [slug, model] of native) models.set(slug, model);
        } else if (
            dashScopeOrigin({ base_url: provider.base_url }) === "https://token-plan.ap-southeast-1.maas.aliyuncs.com" &&
            (models.has("happywan") || models.has("wan3.0-video"))
        ) {
            for (const slug of HappyHorseModels) {
                if (!models.has(slug)) {
                    models.set(slug, compatibleModelToCatalog({ model: {}, slug, free: preset.local }));
                }
            }
        }
    }

    return [...models.values()];
};

export default listModels;
