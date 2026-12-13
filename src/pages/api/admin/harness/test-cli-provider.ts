import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";
import { z } from "zod";
import { isCliProvider } from "@/src/dict/harness-provider-dict";
import grabSuperAdminUser from "@/src/functions/backend/backups/grab-super-admin-user";
import grabModelCandidate from "@/src/functions/backend/db/harness/grab-model-candidate";
import generateText from "@/src/harness/text/generate-text";
import HarnessError from "@/src/harness/harness-error";
import { runWithHarnessUsageScope } from "@/src/harness/usage/harness-usage-scope";
import safeErrorMessage from "@/src/utils/safe-error-message";

export const handler: BunextAPIRouteHandler<APIResponseObject<Record<string, never>>> = async ({ req, body }) => {
    try {
        const user = await grabSuperAdminUser({ req });
        const parsed = z.strictObject({ model_id: z.int().positive() }).safeParse(body);
        if (!user?.id || req.method !== "POST" || !parsed.success)
            return { success: false, msg: "A super admin must select a saved CLI model." };
        const candidate = await grabModelCandidate({ model_id: parsed.data.model_id, harness: "text" });
        if (!isCliProvider(candidate.provider.kind)) return { success: false, msg: "Select a CLI model." };
        const answer = await runWithHarnessUsageScope({
            scope: { user_id: user.id },
            task: () => generateText({
                candidates: [candidate], signal: req.signal,
                messages: [{ role: "user", content: "Respond with only the word OK." }],
            }),
        });
        const success = answer.text?.trim() === "OK" && !answer.tool_calls.length;
        return { success, msg: success ? "The CLI model replied successfully." : "The model returned an unexpected answer." };
    } catch (error) {
        return { success: false, msg: error instanceof HarnessError ? error.message : safeErrorMessage({ error }) };
    }
};
