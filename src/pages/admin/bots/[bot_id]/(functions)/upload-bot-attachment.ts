import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import { AppData } from "@/src/data/app-data";
import type { BotMessageAttachment } from "@/src/types";

type Params = {
    file: File;
    /**
     * The install's own limit in bytes (from the conversation's page
     * props); the code's default when left out.
     */
    max_bytes?: number | null;
};

/**
 * Uploads one file for the next message. Files over the size limit are
 * refused here, before they're read.
 */
export default async function uploadBotAttachment({
    file,
    max_bytes,
}: Params): Promise<APIResponseObject<BotMessageAttachment>> {
    const limit = max_bytes && max_bytes > 0 ? max_bytes : AppData.BotAttachmentMaxBytes;

    if (file.size > limit) {
        return {
            success: false,
            msg: `Too big: files can be up to ${Math.round(limit / 1024 / 1024)} MB.`,
        };
    }

    const body = new FormData();
    body.append("file", file, file.name || "file");

    return await fetchApi<FormData, APIResponseObject<BotMessageAttachment>>(
        "/api/admin/bots/upload-attachment",
        { method: "POST", body },
    );
}
