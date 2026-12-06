/**
 * Cloudflare's AI REST API (Workers AI and AI Gateway's unified API) at
 * `https://api.cloudflare.com/client/v4/accounts/<account>/ai/v1`. Chat,
 * embeddings and responses are OpenAI-compatible there, but `/v1/models`
 * answers `7001 GET not supported`: the model list lives beside it, at
 * `<account>/ai/models/search`. Returns that `.../ai` root, or null for any
 * other host.
 */
export default function cloudflareAiRoot({ base_url }: { base_url?: string | null }) {
    if (!base_url) return null;

    try {
        const url = new URL(base_url);

        if (url.hostname != "api.cloudflare.com") return null;

        const match = url.pathname.match(/^(\/client\/v4\/accounts\/[^/]+\/ai)(?:\/|$)/);

        return match ? `${url.origin}${match[1]}` : null;
    } catch {
        return null;
    }
}
