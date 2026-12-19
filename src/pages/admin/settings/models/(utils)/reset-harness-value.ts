import type { HarnessFormValue } from "@/src/types";

/** Match an unconfigured harness, inheriting wherever a default exists. */
export default function resetHarnessValue({ inherit }: { inherit: boolean }): HarnessFormValue {
    return {
        inherit,
        provider_id: null,
        model_id: null,
        enabled: true,
        fallback: true,
        fallback_model_ids: [],
        sees_images: false,
    };
}
