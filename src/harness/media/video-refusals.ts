import { AppData } from "@/src/data/app-data";
import globalCache from "@/src/utils/global-cache";

export type VideoRefusals = {
    /**
     * Whether this candidate's provider refused a native video recently
     * enough that trying it again would only fail the same way.
     */
    get(params: { key: string; now?: number }): boolean;
    /**
     * Remembers that this candidate's provider refused a native video.
     */
    set(params: { key: string; now?: number }): void;
    clear(): void;
};

/**
 * The candidates whose provider refused a native video, and when.
 *
 * A provider that routes by modality (OpenRouter) refuses the same video
 * on every turn the transcript resends it, so the refusal is remembered:
 * a later call reads the video instead of paying for a call that fails
 * the same way and saying so again.
 *
 * The refusal is forgotten after `AppData.HarnessVideoRefusalMs`: it is
 * the provider's routing that refused, and that routing can be fixed.
 */
export function createVideoRefusals(): VideoRefusals {
    const refused = new Map<string, number>();

    return {
        get({ key, now = Date.now() }) {
            const at = refused.get(key);

            if (at === undefined) return false;

            if (now - at >= AppData.HarnessVideoRefusalMs) {
                refused.delete(key);
                return false;
            }

            return true;
        },
        set({ key, now = Date.now() }) {
            refused.set(key, now);
        },
        clear() {
            refused.clear();
        },
    };
}

/**
 * The refusals every harness call shares.
 *
 * Held on `globalThis`, like the cooldowns: bunext bundles the queue and
 * the API routes separately, and a module-scoped map exists once per
 * bundle, so one copy's memory would leave the other trying the video
 * again.
 */
const slot = globalCache<VideoRefusals>({ name: "cobble.harnessVideoRefusals" });
const refusals = slot.get() || createVideoRefusals();

slot.set(refusals);

export default refusals;
