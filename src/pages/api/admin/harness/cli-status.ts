import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";
import { z } from "zod";
import { account as accountSchema } from "@/packages/cli-provider-protocol";
import grabHarnessModelEntries from "@/src/functions/backend/db/harness/grab-harness-model-entries";
import grabHarnessProviders from "@/src/functions/backend/db/harness/grab-harness-providers";
import { isCliProvider } from "@/src/dict/harness-provider-dict";
import grabSuperAdminUser from "@/src/functions/backend/backups/grab-super-admin-user";
import HarnessError from "@/src/harness/harness-error";
import { cliStatus } from "@/src/harness/providers/cli/client";

/**
 * - `provider_id`: that saved row's account, and its synced models
 * - `account`: an account a new sign-in just made (`cli-login`), before it is saved
 * - neither: only whether the CLI is installed, for a new account not signed in yet
 */
const target = z.object({
    kind: z.string(),
    provider_id: z.int().positive().optional(),
    account: accountSchema.optional(),
});

export const handler: BunextAPIRouteHandler<APIResponseObject<{ models: { id: number; slug: string }[] }>> = async ({ req, body }) => {
    try {
        const parsed = target.safeParse(body);
        if (req.method !== "POST" || !(await grabSuperAdminUser({ req }))?.id || !parsed.success || !isCliProvider(parsed.data.kind))
            return { success: false, msg: "Only a super admin can check a CLI provider." };
        const { kind, provider_id } = parsed.data;
        let account = parsed.data.account;
        if (provider_id) {
            const row = (await grabHarnessProviders({ provider_id }))[0];
            if (!row || row.kind !== kind) return { success: false, msg: "That provider is not this CLI." };
            account = row.cli_account || undefined;
        }
        const info = await cliStatus(kind, true, account);
        if (!info.installed) return { success: false, msg: "CLI not installed in the companion." };
        // A new account has not signed in yet; the default login's state is not its own.
        if (!provider_id && !account)
            return { success: false, singleRes: { models: [] }, msg: `CLI ${info.cli_version} is installed.` };
        if (info.authenticated && !info.models.length)
            return { success: false, msg: "Signed in, but no models could be listed. Check the companion configuration." };
        const models = provider_id
            ? (await grabHarnessModelEntries())
                .filter(({ row, model }) => row.provider_id === provider_id && info.models.includes(model.slug))
                .map(({ option }) => ({ id: option.id, slug: option.slug }))
            : [];
        return {
            success: info.authenticated,
            singleRes: { models: info.authenticated ? models : [] },
            msg: info.authenticated
                ? `Signed in · CLI ${info.cli_version} · Configured models: ${info.models.join(", ")}`
                : `CLI ${info.cli_version} is installed. Sign in and check again.`,
        };
    } catch (error) {
        return { success: false, msg: error instanceof HarnessError ? error.message : "Could not check the companion." };
    }
};
