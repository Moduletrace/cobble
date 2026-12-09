import { AppData } from "@/src/data/app-data";
import { BotAttachmentMaxMbSettingKey } from "@/src/dict/bot-dict";
import type { AttachmentSizeOverview } from "@/src/types";
import grabAppSetting from "./grab-app-setting";

/**
 * The MB a saved setting means. Never saved, or saved as something that
 * isn't a whole number in range, is the code's default: a file limit of
 * zero would refuse every attachment, and an unbounded one would let a
 * single upload take the server's whole body cap.
 */
export function botAttachmentMaxMb({ saved }: { saved?: string | null }) {
    if (saved == undefined || String(saved).trim() == "") return AppData.BotAttachmentMaxMb;

    const mb = Number(saved);

    if (!Number.isInteger(mb) || mb < 1 || mb > AppData.BotAttachmentMaxMbMax) {
        return AppData.BotAttachmentMaxMb;
    }

    return mb;
}

/**
 * The biggest file one chat message (or task) may carry, in bytes: the
 * install's own number (`bot_attachment_max_mb`, Settings > General),
 * else `AppData.BotAttachmentMaxBytes`.
 */
export async function grabBotAttachmentMaxBytes() {
    const mb = botAttachmentMaxMb({
        saved: await grabAppSetting({ key: BotAttachmentMaxMbSettingKey }),
    });

    return mb * 1024 * 1024;
}

/**
 * The number with its default and ceiling, for the settings page.
 */
export default async function grabAttachmentSizeOverview(): Promise<AttachmentSizeOverview> {
    return {
        max_mb: botAttachmentMaxMb({
            saved: await grabAppSetting({ key: BotAttachmentMaxMbSettingKey }),
        }),
        default_mb: AppData.BotAttachmentMaxMb,
        max: AppData.BotAttachmentMaxMbMax,
    };
}
