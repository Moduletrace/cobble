type Params = {
    job_id: number | string;
    /**
     * What the next attempt is told (`ClosingRetryNote`).
     */
    failure: { note: string; reason: string; attempt: number };
    /**
     * Unix ms the retry may start at.
     */
    available_at: number;
};

/**
 * Records on a reply waiting for its retry why the last attempt's answer
 * went unsent (`params.closing_failure`, merged into its params, never
 * replacing them) and brings the retry forward to `available_at`. Only a
 * job still pending: one that was stopped or cancelled meanwhile is left
 * alone.
 */
export default function recordClosingRetrySql({ job_id, failure, available_at }: Params) {
    return {
        sql: `UPDATE bots_queue
              SET params = json_set(CASE WHEN json_valid(params) THEN params ELSE '{}' END, '$.closing_failure', json(?)),
                  available_at = ?
              WHERE id = ? AND status = 'pending'`,
        values: [JSON.stringify(failure), available_at, Number(job_id) || 0],
    };
}
