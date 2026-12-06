import HarnessError from "../../harness-error";
import type { HarnessCandidate } from "../../types";
import audioMimeType from "./audio-mime-type";
import providerRequest from "./provider-request";
import { vercelGatewayHeaders } from "./vercel-gateway-hosts";

type Params = {
    candidate: HarnessCandidate;
    audio: { data: Uint8Array; format: string };
    signal: AbortSignal;
};

/**
 * Vercel AI Gateway's own transcription route, `POST /v4/ai/transcription-model`
 * on the host root: the model goes in `ai-model-id`, the audio as base64 with
 * its media type, and the transcript comes back at `text`. The gateway's
 * `/v1/audio/transcriptions` doesn't exist (404).
 */
export default async function vercelGatewayTranscribe({
    candidate,
    audio,
    signal,
}: Params): Promise<{ text: string }> {
    const { provider, model } = candidate;
    const name = provider.name || "Vercel AI Gateway";

    const res = await providerRequest({
        provider,
        base_url: new URL(provider.base_url).origin,
        path: "/v4/ai/transcription-model",
        headers: vercelGatewayHeaders({ model: model.slug, spec: "transcription" }),
        json: {
            audio: Buffer.from(audio.data).toString("base64"),
            mediaType: audioMimeType({ format: audio.format }),
        },
        signal,
        candidate_key: candidate.key,
    });

    const json = await res.json().catch(() => null);

    if (json === null) {
        throw new HarnessError({
            message: `${name} returned an unreadable transcript.`,
            retryable: true,
            candidate_key: candidate.key,
        });
    }

    const text = String(json?.text ?? "").trim();

    if (!text) {
        throw new HarnessError({
            message: `${name} returned an empty transcript.`,
            retryable: true,
            candidate_key: candidate.key,
        });
    }

    return { text };
}
