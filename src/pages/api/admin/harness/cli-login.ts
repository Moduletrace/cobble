import type { BunextAPIRouteHandler } from "@moduletrace/bunext/types";
import { z } from "zod";
import { account as accountSchema } from "@/packages/cli-provider-protocol";
import { loginRequest } from "@/packages/cli-provider-protocol/login";
import grabSuperAdminUser from "@/src/functions/backend/backups/grab-super-admin-user";
import grabHarnessProviders from "@/src/functions/backend/db/harness/grab-harness-providers";
import HarnessError from "@/src/harness/harness-error";
import { cliLogin } from "@/src/harness/providers/cli/client";
import isSameOriginUpgrade from "@/src/utils/is-same-origin-upgrade";

/**
 * Which account a sign-in is for, decided here and never taken on the
 * browser's word for a saved row: `provider_id` signs that row's own
 * account in or out; a new sign-in (`start` with neither) gets a fresh
 * account, returned so the poll, the confirmation and the save name it.
 */
const target = z.object({
    provider_id: z.int().positive().optional(),
    account: accountSchema.optional(),
});

export const handler: BunextAPIRouteHandler<Response> = async ({ req, body }) => {
    const reply = (data: object) => Response.json(data, { headers: { "Cache-Control": "no-store" } });
    try {
        const user = await grabSuperAdminUser({ req });
        if (req.method !== "POST" || !user?.csrf || !isSameOriginUpgrade({ req }))
            return reply({ success: false, msg: "Only a super admin can manage CLI sign-in." });
        const picked = target.safeParse(body);
        if (!picked.success || typeof body !== "object" || !body)
            return reply({ success: false, msg: "Check the sign-in details and try again." });
        // The rest is the companion's own request; these two are only ours.
        const rest: Record<string, unknown> = { ...body };
        delete rest.provider_id;
        delete rest.account;
        let account: string | undefined;
        if (picked.data.provider_id) {
            const row = (await grabHarnessProviders({ provider_id: picked.data.provider_id }))[0];
            if (!row || row.kind !== rest.provider)
                return reply({ success: false, msg: "That provider is not this CLI." });
            account = row.cli_account || undefined;
        } else if (rest.action === "start") {
            account = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
        } else {
            account = picked.data.account;
        }
        const parsed = loginRequest.safeParse({ ...rest, ...(account ? { account } : {}) });
        if (!parsed.success) return reply({ success: false, msg: "Check the sign-in details and try again." });
        const result = await cliLogin(parsed.data, user.csrf);
        return reply({ success: true, singleRes: { ...result, ...(picked.data.provider_id ? {} : { account }) } });
    } catch (error) {
        return reply({ success: false, msg: error instanceof HarnessError ? error.message : "Could not connect to the CLI." });
    }
};
