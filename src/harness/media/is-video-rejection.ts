import HarnessError from "../harness-error";

/**
 * A refusal that is about the video part, not the model: a modality
 * routing 404, or a request the provider rejected for how the video
 * was sent. A dead key, a rate limit or an outage is not this - those
 * still bench the candidate and fall back.
 */
export default function isVideoRejection(error: unknown) {
    if (!(error instanceof HarnessError)) return false;
    if (error.retryable || error.provider_wide || error.fatal) return false;

    const message = error.message.toLowerCase();

    if (error.status == 400 || error.status == 404 || error.status == 422) {
        return (
            message.includes("video") ||
            message.includes("no allowed providers are available for the selected model") ||
            message.includes("modality") ||
            message.includes("unsupported") ||
            message.includes("invalid") ||
            message.includes("no endpoints found")
        );
    }

    return false;
}
