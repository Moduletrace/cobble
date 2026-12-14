import userAuth from "@/src/functions/backend/auth/user-auth";
import grabBotGraphic from "@/src/functions/backend/db/bot-graphics/grab-bot-graphic";
import { BotGraphicIdSchema } from "@/src/schemas/bot-graphic-schema";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * `GET ?graphic_id=`: a graphic's HTML as its bot wrote it, for Copy HTML.
 * Only the user it was made for reads it (`grabBotGraphic`, the same reach
 * as `/graphics/<id>`). It goes to the clipboard as text: never render it
 * on the app's origin.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<{ html: string }>> = async ({ req, query }) => {
    try {
        if (req.method != "GET") {
            throw new AppError(`Method not allowed`);
        }

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) {
            return { success: false, msg: `Unauthorized`, logoutUser: true };
        }

        const { graphic_id } = parseWithSchema({ schema: BotGraphicIdSchema, data: query });
        const graphic = await grabBotGraphic({ graphic_id, user_id: user.id });

        if (!graphic?.html) throw new AppError(`This graphic isn't available.`);

        return { success: true, singleRes: { html: graphic.html } };
    } catch (error: unknown) {
        return { success: false, msg: safeErrorMessage({ error }) };
    }
};
