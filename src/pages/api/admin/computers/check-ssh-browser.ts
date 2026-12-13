import authorizeSshBrowserRequest from "@/src/functions/backend/computers/ssh/authorize-ssh-browser-request";
import setupSshBrowser from "@/src/functions/backend/computers/ssh/setup-ssh-browser";
import type { SshBrowserReport } from "@/src/utils/parse-ssh-browser-report";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Tests an SSH computer's browser again (after root installed what it
 * asked for, or to see it still launches) and records what it found.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<SshBrowserReport>> = async ({ req, body }) => {
    try {
        const auth = await authorizeSshBrowserRequest({ req, body });

        if (!auth) return { success: false, msg: "Unauthorized", logoutUser: true };

        const report = await setupSshBrowser({ computer_id: auth.computer_id, mode: "check", user_id: auth.user_id });

        return { success: report.state != "failed", msg: report.message, singleRes: report };
    } catch (error: any) {
        return { success: false, msg: safeErrorMessage({ error, fallback: "Couldn't check the browser." }) };
    }
};
