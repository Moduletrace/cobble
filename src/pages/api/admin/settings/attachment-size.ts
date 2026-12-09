import grabSuperAdminUser from "@/src/functions/backend/backups/grab-super-admin-user";
import grabAttachmentSizeOverview from "@/src/functions/backend/db/app-settings/grab-bot-attachment-max-bytes";
import saveAppSetting from "@/src/functions/backend/db/app-settings/save-app-setting";
import logEvent, { grabRequestIP } from "@/src/functions/backend/logger";
import { BotAttachmentMaxMbSettingKey } from "@/src/dict/bot-dict";
import { SaveAttachmentSizeRequestSchema } from "@/src/schemas/bot-schema";
import type { AttachmentSizeOverview } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Super admin only: the biggest file one chat message (or task) may
 * carry, in MB. Zero puts the code's default back.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<AttachmentSizeOverview>> = async ({ req, body }) => {
    try {
        if (req.method != "POST") throw new AppError(`Method not allowed`);

        const user = await grabSuperAdminUser({ req });

        if (!user?.id) throw new AppError(`Only a super admin can change how big attachments may be.`);

        const { max_mb } = parseWithSchema({ schema: SaveAttachmentSizeRequestSchema, data: body });

        await saveAppSetting({
            key: BotAttachmentMaxMbSettingKey,
            value: max_mb > 0 ? String(max_mb) : null,
        });

        await logEvent({
            title: "Attachment size changed",
            category: "system",
            user_id: user.id,
            plain_text: `User #${user.id} set attachments to take up to ${max_mb || "the default number of"} MB.`,
            metadata: { max_mb },
            ip_address: grabRequestIP(req),
        });

        return { success: true, singleRes: await grabAttachmentSizeOverview() };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
