import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import type { ConversationExportRequest } from "@/src/schemas/bot-schema";
import type { ConversationExport } from "@/src/types";

/**
 * The conversation's active session, for "Copy chat" (with `debug`, and
 * the debug logs of every run in it).
 */
export default async function fetchConversationExport({
    bot_id,
    workspace_id,
    debug,
}: ConversationExportRequest) {
    return await fetchApi<
        ConversationExportRequest,
        APIResponseObject<ConversationExport>
    >(`/api/admin/bots/conversation-export`, {
        method: "POST",
        body: { bot_id, workspace_id, debug },
    });
}
