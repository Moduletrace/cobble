import type { HarnessProviderConfig } from "../types";

/**
 * Whether a provider accepts a native video part
 * (`{ type: "video_url", video_url: { url } }`) on its chat endpoint.
 *
 * Only OpenRouter documents that shape, data URLs included; every other
 * route goes through the reading cascade instead. Gemini's own video
 * shape is a different API, and the rest of the installed providers are
 * unconfirmed - sending a part they don't document risks a silent drop
 * or a failed turn. Shortcut: widen when a provider's video part is
 * confirmed in its docs.
 */
export default function videoPartAccepted({ provider }: { provider?: HarnessProviderConfig | null }) {
    if (!provider) return false;
    if (provider.kind == "openrouter") return true;

    try {
        return new URL(provider.base_url).hostname == "openrouter.ai";
    } catch {
        return false;
    }
}
