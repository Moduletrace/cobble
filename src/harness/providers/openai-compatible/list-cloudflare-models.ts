import HarnessError from "../../harness-error";
import type { HarnessCatalogModel, HarnessProviderConfig } from "../../types";
import cloudflareModelToCatalog, { type CloudflareModel } from "./cloudflare-model-to-catalog";
import providerRequest from "./provider-request";

const PerPage = 100;
/**
 * A bound on the paging, far past the catalog's size, so a listing that
 * never says it is done can't loop.
 */
const MaxPages = 30;

type Params = {
    provider: HarnessProviderConfig;
    /**
     * `https://api.cloudflare.com/client/v4/accounts/<account>/ai`.
     */
    root: string;
    signal?: AbortSignal;
};

/**
 * Every model Cloudflare's `ai/models/search` lists, page by page, kept to
 * the tasks a harness calls. Its `/ai/v1/models` doesn't exist.
 */
export default async function listCloudflareModels({
    provider,
    root,
    signal,
}: Params): Promise<HarnessCatalogModel[]> {
    const rows: CloudflareModel[] = [];

    for (let page = 1; page <= MaxPages; page++) {
        const res = await providerRequest({
            provider,
            base_url: root,
            path: `/models/search?per_page=${PerPage}&page=${page}`,
            method: "GET",
            signal,
        });

        const json = await res.json().catch(() => null);

        if (!json || !Array.isArray(json.result)) {
            throw new HarnessError({
                message: `${provider.name || "Cloudflare"} returned an unreadable model list.`,
                retryable: true,
            });
        }

        rows.push(...json.result);

        if (json.result.length < PerPage) break;
    }

    const seen = new Set<string>();

    return rows
        .map((model) => cloudflareModelToCatalog({ model }))
        .filter((model): model is HarnessCatalogModel => {
            if (!model || seen.has(model.slug)) return false;
            seen.add(model.slug);
            return true;
        });
}
