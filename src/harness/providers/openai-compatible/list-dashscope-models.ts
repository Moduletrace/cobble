import HarnessError from "../../harness-error";
import type {
    HarnessCatalogModel,
    HarnessProviderConfig,
} from "../../types";
import dashscopeModelToCatalog, {
    type DashScopeModel,
} from "./dashscope-model-to-catalog";
import { dashScopeOrigin } from "./dashscope-hosts";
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
     * Whether the provider's own models are free (a local provider).
     */
    free?: boolean;
    signal?: AbortSignal;
};

/**
 * Every model DashScope's native `GET /api/v1/models` lists, page by
 * page, with the modalities it declares. Returns null when the host
 * doesn't serve it (Token Plan 404s it) or the answer can't be read:
 * enrichment is best-effort, and the caller keeps the slug guess then.
 * An empty first page is also null, so a host that answers an empty
 * list never wipes the catalog's richer rows.
 */
export default async function listDashscopeModels({
    provider,
    free = false,
    signal,
}: Params): Promise<Map<string, HarnessCatalogModel> | null> {
    const by_slug = new Map<string, HarnessCatalogModel>();

    try {
        for (let page_no = 1; page_no <= MaxPages; page_no++) {
            const res = await providerRequest({
                provider,
                base_url: dashScopeOrigin({ base_url: provider.base_url }),
                path: `/api/v1/models?page_no=${page_no}&page_size=${PerPage}`,
                method: "GET",
                signal,
            });

            const json = await res.json().catch(() => null);
            const models = json?.output?.models;

            if (!Array.isArray(models)) {
                if (page_no === 1) return null;
                throw new HarnessError({ message: "Incomplete DashScope model list.", retryable: true });
            }

            for (const row of models as DashScopeModel[]) {
                const catalog = dashscopeModelToCatalog({ model: row, free });

                if (catalog && !by_slug.has(catalog.slug)) {
                    by_slug.set(catalog.slug, catalog);
                }
            }

            if (models.length < PerPage) break;
            if (page_no === MaxPages) {
                throw new HarnessError({ message: "Incomplete DashScope model list.", retryable: true });
            }
        }
    } catch (error) {
        // Once native-only ids have appeared, falling back would remove them.
        if (by_slug.size || signal?.aborted) throw error;
        return null;
    }

    return by_slug.size ? by_slug : null;
}
