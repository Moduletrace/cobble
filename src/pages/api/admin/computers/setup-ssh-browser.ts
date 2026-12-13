import authorizeSshBrowserRequest from "@/src/functions/backend/computers/ssh/authorize-ssh-browser-request";
import setupSshBrowser from "@/src/functions/backend/computers/ssh/setup-ssh-browser";
import sshBrowserLock from "@/src/functions/backend/computers/ssh/ssh-browser-lock";
import AppError from "@/src/utils/app-error";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Starts installing an SSH computer's headless browser (`setupSshBrowser`)
 * and answers at once: an install takes minutes, so its progress reaches
 * the page as `server:computer-updated` pushes.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject> = async ({ req, body }) => {
    try {
        const auth = await authorizeSshBrowserRequest({ req, body });

        if (!auth) return { success: false, msg: "Unauthorized", logoutUser: true };

        if (sshBrowserLock.busy({ key: auth.computer_id })) {
            throw new AppError("The browser on this server is already being set up or checked. Wait for it to finish.");
        }

        void setupSshBrowser({ computer_id: auth.computer_id, mode: "install", user_id: auth.user_id }).catch(() => {});

        return { success: true, msg: "Setting up the browser. This takes a few minutes." };
    } catch (error: any) {
        return { success: false, msg: safeErrorMessage({ error, fallback: "Couldn't set up the browser." }) };
    }
};
