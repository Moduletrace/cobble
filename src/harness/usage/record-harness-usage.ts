import BunSQLite from "@moduletrace/bun-sqlite";
import type {
    BUN_SQLITE_COBBLE_TOKEN_USAGES,
    BunSQLiteTables,
} from "@/db/types/db";
import { logError } from "@/src/functions/backend/logger";
import type { HarnessCallContext } from "./call-context-parts";
import { grabHarnessUsageScope } from "./harness-usage-scope";
import recordCallContext from "./record-call-context";
import type { HarnessUsageCall, HarnessUsageScope } from "./types";

type Params = {
    /**
     * The scope the call ran under. Left out, the ambient one
     * (`grabHarnessUsageScope`) is used, which is what every entry point
     * does: the ids came in through `runWithHarnessUsageScope`.
     */
    scope?: HarnessUsageScope;
    /**
     * Which harness and which model answered, with what the provider
     * reported it cost.
     */
    call: HarnessUsageCall;
    /**
     * What the model was sent, kept for the Context tab of the call's modal.
     */
    context?: HarnessCallContext;
};

/**
 * Writes one model call into `token_usages`: the tokens it spent, on which
 * model and provider, for whom, and which message or job it was for. This
 * is what a message's token line, a bot's and a provider's totals and the
 * usage page all read.
 *
 * Never throws: a model that answered must not have its answer lost
 * because the bookkeeping failed. A call without an owner (no scope, no
 * user) is not written at all, since nothing could show it.
 */
export default async function recordHarnessUsage({ scope, call, context }: Params) {
    const resolved = scope || grabHarnessUsageScope();
    const user_id = Number(resolved?.user_id) || null;

    if (!user_id) return;

    let usage_id = 0;

    try {
        const row: BUN_SQLITE_COBBLE_TOKEN_USAGES = {
            user_id,
            bot_id: numberOrNull(resolved?.bot_id),
            workspace_id: numberOrNull(resolved?.workspace_id),
            session_id: numberOrNull(resolved?.session_id),
            message_id: numberOrNull(resolved?.message_id),
            job_id: numberOrNull(resolved?.job_id),
            harness: call.harness,
            provider_id: call.provider_id,
            provider_name: call.provider_name,
            model_id: call.model_id,
            model_slug: call.model_slug,
            prompt_tokens: Math.max(0, Math.round(call.prompt_tokens || 0)),
            cached_tokens: Math.max(0, Math.round(call.cached_tokens || 0)),
            completion_tokens: Math.max(0, Math.round(call.completion_tokens || 0)),
            cost: typeof call.cost == "number" && Number.isFinite(call.cost) ? call.cost : undefined,
            settings: call.settings ? JSON.stringify(call.settings) : undefined,
        };

        const res = await BunSQLite.insert<
            BUN_SQLITE_COBBLE_TOKEN_USAGES,
            (typeof BunSQLiteTables)[number]
        >({
            table: "token_usages",
            data: [row],
        });

        if (!res.success) {
            throw new Error(res.msg || `The usage wasn't saved.`);
        }

        usage_id = Number(res.postInsertReturn?.insertId) || 0;
    } catch (error: unknown) {
        await logError({
            title: "Model usage not recorded",
            category: "llm",
            error,
            metadata: {
                harness: call.harness,
                model_slug: call.model_slug || null,
                provider_name: call.provider_name || null,
                user_id,
            },
        }).catch(() => {});
    }

    if (!usage_id || !context || !resolved) return;

    await recordCallContext({ token_usage_id: usage_id, scope: resolved, context }).catch(async (error: unknown) => {
        await logError({
            title: "Model call context not recorded",
            category: "llm",
            error,
            metadata: { token_usage_id: usage_id, harness: call.harness, user_id },
        }).catch(() => {});
    });
}

/**
 * SQLite stores NULL for what isn't given; `Number(undefined)` is NaN,
 * which bun-sqlite would refuse. An absent id is `undefined`, not `null`:
 * bun-sqlite's row types spell "no value" that way.
 */
function numberOrNull(value: unknown): number | undefined {
    const number = Number(value);

    return Number.isFinite(number) && number > 0 ? number : undefined;
}
