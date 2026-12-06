/**
 * Vercel AI Gateway. Its OpenAI-compatible API (`/v1`) has chat, embeddings
 * and images but no `/audio/*` routes: speech and transcription live on its
 * own `/v4/ai/*` API at the host root, with the model in a header.
 */
export function isVercelGatewayHost({ base_url }: { base_url?: string | null }) {
    if (!base_url) return false;

    try {
        return new URL(base_url).hostname == "ai-gateway.vercel.sh";
    } catch {
        return false;
    }
}

/**
 * The headers the gateway's `/v4/ai/*` routes read the call from: which
 * model, and which version of its protocol and the model's spec.
 */
export function vercelGatewayHeaders({
    model,
    spec,
}: {
    model: string;
    spec: "transcription" | "speech";
}): Record<string, string> {
    return {
        "ai-gateway-protocol-version": "0.0.1",
        [`ai-${spec}-model-specification-version`]: "4",
        "ai-model-id": model,
    };
}
