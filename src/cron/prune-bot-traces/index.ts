import BunSQLite from "@moduletrace/bun-sqlite";
import { CallContextData } from "@/src/data/call-context-data";
import { grabBotTraceKeepDays } from "@/src/functions/backend/db/app-settings/grab-bot-trace-keep-days";

/**
 * Deletes run traces (`bot_job_traces`, the conversation's debug view)
 * older than the install's retention (`grabBotTraceKeepDays`). Deleting a
 * job takes its traces with it (foreign keys), so this only takes what no
 * daily job prune would. What each model call was sent goes with them; its
 * parts go once no kept call can name them (`CallContextData`).
 */
export default async function pruneBotTraces() {
    const cutoff = Date.now() - (await grabBotTraceKeepDays()) * 24 * 60 * 60 * 1000;

    await BunSQLite.sql({
        sql: `DELETE FROM harness_call_contexts WHERE created_at < ?`,
        values: [cutoff],
    });
    await BunSQLite.sql({
        sql: `DELETE FROM harness_call_context_parts WHERE used_at < ?`,
        values: [cutoff - CallContextData.PartPruneMarginMs],
    });

    return await BunSQLite.sql({
        sql: `DELETE FROM bot_job_traces WHERE created_at < ? RETURNING id`,
        values: [cutoff],
    });
}