import grabSuperAdminUser from "@/src/functions/backend/backups/grab-super-admin-user";
import grabMemoryReviewSetting from "@/src/functions/backend/db/app-settings/grab-memory-review-setting";
import saveAppSetting from "@/src/functions/backend/db/app-settings/save-app-setting";
import logEvent, { grabRequestIP } from "@/src/functions/backend/logger";
import { MemoryReviewOff, MemoryReviewSettingKey } from "@/src/dict/memory-review-dict";
import { SaveMemoryReviewSettingSchema } from "@/src/schemas/memory-update-schema";
import type { MemoryReviewSettingOverview } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Super admin only: turns the memory review on or off for the whole
 * install.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<MemoryReviewSettingOverview>> = async ({
    req,
    body,
}) => {
    try {
        if (req.method != "POST") throw new AppError(`Method not allowed`);

        const user = await grabSuperAdminUser({ req });

        if (!user?.id) throw new AppError(`Only a super admin can change whether bots remember by themselves.`);

        const { enabled } = parseWithSchema({ schema: SaveMemoryReviewSettingSchema, data: body });

        await saveAppSetting({ key: MemoryReviewSettingKey, value: enabled ? null : MemoryReviewOff });

        await logEvent({
            title: "Memory review changed",
            category: "system",
            user_id: user.id,
            plain_text: `User #${user.id} turned the memory review ${enabled ? "on" : "off"}.`,
            metadata: { enabled },
            ip_address: grabRequestIP(req),
        });

        return { success: true, singleRes: await grabMemoryReviewSetting() };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
