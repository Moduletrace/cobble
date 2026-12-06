import grabSuperAdminUser from "@/src/functions/backend/backups/grab-super-admin-user";
import grabConnectorSettingsOverview from "@/src/functions/backend/db/connectors/grab-connector-settings-overview";
import saveAppSetting from "@/src/functions/backend/db/app-settings/save-app-setting";
import logEvent, { grabRequestIP } from "@/src/functions/backend/logger";
import { ConnectorActionsPerRunSettingKey } from "@/src/dict/connector-dict";
import { SaveConnectorSettingsRequestSchema } from "@/src/schemas/connector-schema";
import type { ConnectorSettingsOverview } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Super admin only: how many connector actions one run may take. Zero puts
 * the code's default back. Read at the start of each run.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<ConnectorSettingsOverview>> = async ({ req, body }) => {
    try {
        if (req.method != "POST") throw new AppError(`Method not allowed`);

        const user = await grabSuperAdminUser({ req });

        if (!user?.id) throw new AppError(`Only a super admin can change the connector settings.`);

        const { actions_per_run } = parseWithSchema({ schema: SaveConnectorSettingsRequestSchema, data: body });

        await saveAppSetting({
            key: ConnectorActionsPerRunSettingKey,
            value: actions_per_run > 0 ? String(actions_per_run) : null,
        });

        await logEvent({
            title: "Connector settings changed",
            category: "system",
            user_id: user.id,
            plain_text: `User #${user.id} set connector actions per run to ${actions_per_run || "the default"}.`,
            metadata: { actions_per_run },
            ip_address: grabRequestIP(req),
        });

        return { success: true, singleRes: await grabConnectorSettingsOverview() };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
