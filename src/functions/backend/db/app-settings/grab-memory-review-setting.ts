import { MemoryReviewOff, MemoryReviewSettingKey } from "@/src/dict/memory-review-dict";
import type { MemoryReviewSettingOverview } from "@/src/types";
import grabAppSetting from "./grab-app-setting";

/**
 * Whether bots read a conversation that went quiet for something worth
 * remembering (Settings > General, Memory). On unless it was turned off.
 */
export default async function grabMemoryReviewSetting(): Promise<MemoryReviewSettingOverview> {
    return { enabled: (await grabAppSetting({ key: MemoryReviewSettingKey })) != MemoryReviewOff };
}
