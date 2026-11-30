/**
 * The shapes providers use when their own content filter refused the
 * request (Alibaba's Model Studio: "Input text data may contain
 * inappropriate content.", code `data_inspection_failed`; Azure's
 * `content_filter`; OpenAI's usage-policy refusals).
 */
const ContentFilterPhrases = [
    "inappropriate content",
    "data_inspection_failed",
    "data inspection failed",
    "content_filter",
    "content filter",
    "content management policy",
    "content_policy_violation",
    "content policy",
    "responsibleaipolicyviolation",
    "violates our usage polic",
    "flagged by our moderation",
];

type Params = {
    status: number;
    /**
     * The provider's own words, already read out of its error body.
     */
    detail?: string;
};

/**
 * Whether the provider's content filter refused the call. The flagged text
 * is somewhere in the run's transcript (often a page or a tool's output,
 * not the user's request), so retrying the same transcript is refused the
 * same way: job 698 lost 41 turns to it. A refusal is a 4xx; a filter that
 * is down ("content safety screening is temporarily unavailable", a 503) is
 * an outage, and stays retryable.
 */
export default function isContentFilterError({ status, detail }: Params) {
    if (status < 400 || status >= 500) return false;

    const text = (detail || "").toLowerCase();

    return ContentFilterPhrases.some((phrase) => text.includes(phrase));
}
