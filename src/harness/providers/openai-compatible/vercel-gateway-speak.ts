import HarnessError from "../../harness-error";
import type { HarnessAudioStream, HarnessSpeakParams } from "../../types";
import providerRequest from "./provider-request";
import { vercelGatewayHeaders } from "./vercel-gateway-hosts";

/**
 * Vercel AI Gateway's own speech route, `POST /v4/ai/speech-model` on the
 * host root: the model goes in `ai-model-id` and the audio comes back whole,
 * base64 in a JSON body, so it's handed on as a one-chunk stream. The
 * gateway's `/v1/audio/speech` doesn't exist (404).
 */
export default async function vercelGatewaySpeak({
    candidate,
    text,
    voice,
    format = "mp3",
    signal,
}: HarnessSpeakParams): Promise<HarnessAudioStream> {
    const { provider, model } = candidate;

    const res = await providerRequest({
        provider,
        base_url: new URL(provider.base_url).origin,
        path: "/v4/ai/speech-model",
        headers: vercelGatewayHeaders({ model: model.slug, spec: "speech" }),
        json: { text, ...(voice ? { voice } : {}), outputFormat: format },
        signal,
        candidate_key: candidate.key,
    });

    const json = await res.json().catch(() => null);
    const audio = typeof json?.audio == "string" ? Buffer.from(json.audio, "base64") : null;

    if (!audio?.length) {
        throw new HarnessError({
            message: `${provider.name || "Vercel AI Gateway"} returned no audio.`,
            retryable: true,
            candidate_key: candidate.key,
        });
    }

    const bytes = new Uint8Array(audio);

    return {
        stream: new ReadableStream<Uint8Array>({
            start(controller) {
                controller.enqueue(bytes);
                controller.close();
            },
        }),
        media_type: `audio/${format == "mp3" ? "mpeg" : format}`,
    };
}
