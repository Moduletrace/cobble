import userAuth from "@/src/functions/backend/auth/user-auth";
import ensureSshBrowser from "@/src/functions/backend/computers/ssh/ensure-ssh-browser";
import grabComputerTarget from "@/src/functions/backend/db/computers/grab-computer-target";
import grabUserComputer from "@/src/functions/backend/db/computers/grab-user-computer";
import { ComputerIdRequestSchema } from "@/src/schemas/computer-schema";
import AppError from "@/src/utils/app-error";
import parseWithSchema from "@/src/utils/parse-with-schema";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Gets an SSH computer's browser ready to be looked at, for anyone who
 * reaches the computer: starts its screen, the browser and Playwright MCP
 * where they aren't running (`ensureSshBrowser`), so the view's socket
 * (`/computers/<id>/ssh-desktop`) finds a screen to show. Says why when
 * there is no browser to show.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject> = async ({ req, body }) => {
    try {
        if (req.method != "POST") throw new AppError("Method not allowed");

        const { user } = await userAuth({ req });

        if (!user?.logged_in_status || !user.id) return { success: false, msg: "Unauthorized", logoutUser: true };

        const { computer_id } = parseWithSchema({ schema: ComputerIdRequestSchema, data: body });
        const computer = await grabUserComputer({ computer_id, user_id: user.id });

        if (!computer?.id || computer.connection != "ssh") throw new AppError("Computer not found.");

        const target = await grabComputerTarget({ computer_id });

        if (!target?.ready || target.connection != "ssh") {
            throw new AppError("This computer isn't reachable over SSH.");
        }

        if (target.browser_state != "ready") {
            throw new AppError(
                "This server has no browser set up yet. A super admin sets one up in the computer's settings, under Browser.",
            );
        }

        await ensureSshBrowser({ computer: { ssh: target.ssh, computer_id } });

        return { success: true, msg: "The browser is running." };
    } catch (error: any) {
        return { success: false, msg: safeErrorMessage({ error, fallback: "Couldn't start the server's browser." }) };
    }
};
