import BunSQLite from "@moduletrace/bun-sqlite";
import { AppData } from "@/src/data/app-data";
import recordClosingRetrySql from "./record-closing-retry-sql";

type Params = {
    job_id: number | string;
    note: string;
    reason: string;
    attempt: number;
};

/**
 * A reply that failed on closing mechanics goes back to the queue told why,
 * and soon (`AppData.BotReplyClosingRetryDelayMs`), not after the queue's
 * backoff.
 */
export default async function recordClosingRetry({ job_id, note, reason, attempt }: Params) {
    return await BunSQLite.sql(
        recordClosingRetrySql({
            job_id,
            failure: { note, reason, attempt },
            available_at: Date.now() + AppData.BotReplyClosingRetryDelayMs,
        }),
    );
}
