type Params = {
    /**
     * When the provider said to come back (`HarnessError.retry_at`).
     */
    retry_at: number;
    /**
     * The install's model rest, in ms (`grabModelRestMs`; `Infinity` when
     * unlimited).
     */
    rest_ms: number;
    now?: number;
};

/**
 * When a failed job may be retried after a provider named a time to come
 * back: no later than the model rest, the same cap its models are benched
 * under. A quota that resets in nine days once held a routine's retry for
 * a full day (`AppData.HarnessMaxCooldownMs`) while its other model was
 * free again in 30 seconds, and the next day's run was skipped behind it.
 */
export default function providerRetryAt({ retry_at, rest_ms, now = Date.now() }: Params) {
    return Math.min(retry_at, now + rest_ms);
}
