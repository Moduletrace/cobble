import userAuth from "@/src/functions/backend/auth/user-auth";
import grabTraceMessage from "@/src/functions/backend/db/bot-sessions/grab-trace-message";
import grabCallContext from "@/src/functions/backend/db/usage/grab-call-context";
import { MessageCallContextRequestSchema } from "@/src/schemas/bot-trace-schema";
import type { MessageCallContext } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * What one model call of a message was sent: its system prompt, tools and
 * transcript, for the Context tab of the call's modal. Read when the tab is
 * opened, since a long run's context can be megabytes. The same reach as
 * the message's trace: the conversation's own user, or a super admin.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<MessageCallContext>> = async ({ req, body }) => {
    try {
        if (req.method != "POST") throw new AppError(`Method not allowed`);

        const { user, user_types } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        const { message_id, call_id } = parseWithSchema({
            schema: MessageCallContextRequestSchema,
            data: body,
        });

        const message = await grabTraceMessage({
            message_id,
            user_id: Number(user.id),
            user_types,
        });

        if (!message?.id) throw new AppError(`Message not found.`);

        return { success: true, singleRes: await grabCallContext({ message_id: Number(message.id), call_id }) };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
