import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";
import userAuth from "@/src/functions/backend/auth/user-auth";
import grabUserConversation from "@/src/functions/backend/db/bot-sessions/grab-user-conversation";
import { warmCli } from "@/src/harness/providers/cli/client";
import resolveHarnessCandidates from "@/src/harness/resolve/resolve-harness-candidates";
import { BotConversationRequestSchema } from "@/src/schemas/bot-schema";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";

// The browser identifies only the chat. Resolve its current model and account here.
export const handler: BunextAPIRouteHandler<APIResponseObject<never>> = async ({ req, body }) => {
    try {
        if (req.method !== "POST") return { success: false, msg: "Method not allowed" };
        const { user } = await userAuth({ req });
        if (!user?.logged_in_status || !user.id) return { success: false, msg: "Unauthorized", logoutUser: true };
        const { bot_id, workspace_id } = parseWithSchema({ schema: BotConversationRequestSchema, data: body });
        await grabUserConversation({ user_id: user.id, bot_id, workspace_id });
        const [first] = await resolveHarnessCandidates({ harness: "text", bot_id, workspace_id });
        if (first) await warmCli({ candidate: first });
        return { success: true };
    } catch (error) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
