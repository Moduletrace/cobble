import authorizeSshBrowserRequest from "@/src/functions/backend/computers/ssh/authorize-ssh-browser-request";
import probeSshBrowser from "@/src/functions/backend/computers/ssh/probe-ssh-browser";
import type { SshBrowserProbe } from "@/src/utils/parse-ssh-browser-probe";
import safeErrorMessage from "@/src/utils/safe-error-message";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Lists the browsers installed on an SSH computer and whether it has the
 * virtual screen they run on, so the super admin picks one to set up.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<SshBrowserProbe>> = async ({ req, body }) => {
    try {
        const auth = await authorizeSshBrowserRequest({ req, body });

        if (!auth) return { success: false, msg: "Unauthorized", logoutUser: true };

        const probe = await probeSshBrowser({ computer_id: auth.computer_id });

        return { success: true, msg: probe.report?.message || "", singleRes: probe };
    } catch (error: any) {
        return { success: false, msg: safeErrorMessage({ error, fallback: "Couldn't look for browsers on the server." }) };
    }
};
