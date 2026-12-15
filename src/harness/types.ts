import type { z } from "zod";
import type { HarnessKind } from "@/src/dict/harness-dict";
import type { HarnessProviderKind } from "@/src/dict/harness-provider-dict";
import type { HarnessWireParams } from "@/src/dict/harness-parameter-dict";

/**
 * Part of a user message. Images are an https or `data:` URL; audio is
 * base64 with its format (`mp3`, `wav`, `webm`, `m4a`, ...); video is a
 * `data:` URL in its media type (`video/mp4`, ...).
 */
export type HarnessContentPart =
    | { type: "text"; text: string }
    | ({ type: "image"; name?: string } & HarnessToolImage)
    | { type: "audio"; data: string; format: string; name?: string }
    | { type: "video"; url: string; name?: string };

/**
 * An image a tool returned (a screenshot), or one attached by the user. A
 * text model that sees images gets it as is; for one that doesn't, the
 * media reading harness reads it (`prepareMessagesForModel`). Only `url`
 * is sent to a provider.
 */
export type HarnessToolImage = {
    /**
     * An https or `data:` URL.
     */
    url: string;
    /**
     * What a reading should look for (e.g. a screenshot's buttons and
     * errors), added to the standard reading prompt.
     */
    focus?: string;
    /**
     * Applied to a reading before the model gets it, as the tool's text
     * is (secret values). Pixels a seeing model gets can't be redacted.
     */
    redact?: (text: string) => string;
    /**
     * Came from a tool: only the newest few stay in a run's transcript
     * (`AppData.HarnessToolImagesKept`).
     */
    from_tool?: boolean;
};

/**
 * What a tool hands back: text, or text plus images. The images reach the
 * model in a user turn after the tool results, since tool messages carry
 * text only.
 */
export type HarnessToolOutput = string | { text: string; images: HarnessToolImage[] };

export type HarnessToolCall = {
    id: string;
    name: string;
    /**
     * JSON text, exactly as the model wrote it.
     */
    arguments: string;
    /**
     * Provider-specific tool-call metadata (such as Google Gemini's
     * `extra_content.google.thought_signature` on OpenAI-compatible
     * responses) that must be echoed back on later turns.
     */
    extra_content?: Record<string, unknown>;
};

/**
 * One tool call a run made, and whether it went through (a result that
 * isn't `Error: ...`). Names only, never arguments.
 */
export type HarnessToolUse = {
    name: string;
    ok: boolean;
};

export type HarnessMessage =
    | { role: "system"; content: string }
    | { role: "user"; content: string | HarnessContentPart[] }
    | {
          role: "assistant";
          content: string | null;
          tool_calls?: HarnessToolCall[];
          /**
           * Provider-specific reasoning blocks (such as OpenRouter's
           * `reasoning_details`) that must be echoed back on later turns.
           */
          reasoning_details?: unknown[];
      }
    | { role: "tool"; tool_call_id: string; content: string };

/**
 * What the model sees of a tool.
 */
export type HarnessToolDefinition = {
    name: string;
    description: string;
    /**
     * JSON schema of the arguments object.
     */
    parameters: Record<string, unknown>;
};

/**
 * A tool the text harness can call. Tools are built per run with whatever
 * they act on (bot, user, computer) already bound, so `run` only gets the
 * arguments. Return text for the model (plus any images, see
 * `HarnessToolOutput`); throw to report a failure to it.
 *
 * Own tools describe their arguments with a zod `schema`, checked before
 * `run`. Tools described elsewhere (an MCP server) pass its JSON schema as
 * `parameters` instead and check their own arguments.
 */
export type HarnessTool<Args = any> = {
    name: string;
    description: string;
    schema?: z.ZodType<Args>;
    parameters?: Record<string, unknown>;
    /**
     * Listed by name only until the model loads it with `load_tools`
     * (`runTextLoop`): an extension's or a user browser's tools, whose
     * definitions would otherwise ride along on every turn.
     */
    deferred?: boolean;
    /**
     * The bot's own tools are named by group (`tasks`, `plans`, `files`,
     * ...) so a run short of window can keep a whole family out of every
     * turn and load it by name, while a model with room keeps them all
     * inline (`groupTools`). Extensions have none: they are deferred whole.
     */
    group?: string;
    /**
     * This call's deadline, overriding `AppData.HarnessToolTimeoutMs`: a
     * bigger one for a tool with its own slow work, `null` for none at all
     * (`computer_bash`, whose command may run for hours).
     */
    timeout_ms?: number | null;
    run: (params: { args: Args; signal: AbortSignal }) => Promise<HarnessToolOutput>;
};

/**
 * A provider as the adapters need it: where to call and with which key.
 */
export type HarnessProviderConfig = {
    id?: number;
    kind: HarnessProviderKind;
    name?: string;
    base_url: string;
    api_key?: string;
    /**
     * A CLI provider's account in the companion (`harness_providers.cli_account`);
     * left out, its default login.
     */
    cli_account?: string;
};

/**
 * What the harness knows about a model, from the catalog.
 */
export type HarnessModelInfo = {
    slug: string;
    name?: string;
    input_modalities: string[];
    output_modalities: string[];
    supports_tools: boolean;
    context_length?: number;
    max_output_tokens?: number;
    voices?: string[];
    /**
     * The request fields the provider says it takes (OpenRouter's
     * `supported_parameters`). Undefined when the provider doesn't say
     * (a custom provider's `/models` returns ids only): then no
     * generation setting is sent, since one it rejects would fail the call.
     */
    supported_parameters?: string[];
};

/**
 * A catalog entry as a provider lists it.
 */
export type HarnessCatalogModel = HarnessModelInfo & {
    free: boolean;
    /**
     * Unix ms.
     */
    released_at?: number;
    /**
     * Unix ms. The provider retires the model then.
     */
    expires_at?: number;
    /**
     * Artificial Analysis intelligence index, when the provider shares it.
     */
    intelligence_score?: number;
    /**
     * Artificial Analysis agentic index (tool use, multi-step work).
     */
    agentic_score?: number;
};

/**
 * One provider + model a harness can call, in the order they are tried.
 */
export type HarnessCandidate = {
    /**
     * `<provider id>:<slug>`. Identifies the candidate for cooldowns.
     */
    key: string;
    provider: HarnessProviderConfig;
    model: HarnessModelInfo;
    /**
     * `pinned`: the setting's pick. `fallback`: one of the setting's
     * fallback models, tried in order after it. `auto`: an automatic free
     * pick.
     */
    source: "pinned" | "fallback" | "auto";
};

export type HarnessUsage = {
    prompt_tokens?: number;
    /**
     * Of the prompt tokens, how many the provider served from its cache
     * (billed lower), when it says.
     */
    cached_tokens?: number;
    completion_tokens?: number;
    /**
     * In the provider's currency (USD for OpenRouter), when reported.
     */
    cost?: number;
};

/**
 * What a harness does with a model, for its usage rows and the totals
 * that read them. Mirrors the `harness` column of `token_usages`.
 */
export type HarnessUsageKind =
    | "text"
    | "vision"
    | "summarize"
    | "transcription"
    | "speech"
    | "image"
    | "image_edit"
    | "video"
    | "video_edit"
    | "video_reading"
    | "embedding";

export type HarnessChatParams = {
    candidate: HarnessCandidate;
    messages: HarnessMessage[];
    tools?: HarnessToolDefinition[];
    max_tokens?: number;
    /**
     * Sampling and reasoning fields, keyed by their wire name. The caller
     * only includes what the model advertises.
     */
    params?: HarnessWireParams;
    signal: AbortSignal;
};

export type HarnessChatResult = {
    duration_ms?: number;
    queue_ms?: number;
    retries?: number;
    text: string | null;
    tool_calls: HarnessToolCall[];
    finish_reason?: string;
    usage?: HarnessUsage;
    /**
     * What the model reasoned before answering, when its provider hands it
     * back (`reasoning`, `reasoning_content`) or it wrote it inline in
     * `text` (`stripThinkTags`). Only the debug view shows it: never the
     * bot's answer, history or prompt.
     */
    reasoning?: string | null;
    /**
     * Provider-specific reasoning blocks (such as OpenRouter's
     * `reasoning_details` for Gemini thinking models) echoed back on later
     * tool turns in the same run.
     */
    reasoning_details?: unknown[];
};

export type HarnessAudioInput = {
    data: Uint8Array;
    /**
     * `mp3`, `wav`, `webm`, `m4a`, `ogg`, `flac`.
     */
    format: string;
};

export type HarnessTranscribeParams = {
    candidate: HarnessCandidate;
    audio: HarnessAudioInput;
    language?: string;
    signal: AbortSignal;
};

export type HarnessSpeakParams = {
    candidate: HarnessCandidate;
    text: string;
    voice?: string;
    /**
     * `mp3` unless set.
     */
    format?: string;
    signal: AbortSignal;
};

/**
 * Speech as the provider sends it: the stream starts once the provider
 * answers, so it can play while the rest is still being made.
 */
export type HarnessAudioStream = {
    stream: ReadableStream<Uint8Array>;
    media_type: string;
};

export type HarnessImageParams = {
    candidate: HarnessCandidate;
    prompt: string;
    n?: number;
    /**
     * e.g. `1024x1024`, when the model takes one.
     */
    size?: string;
    /**
     * Reference images: https or `data:` URLs.
     */
    references?: string[];
    signal: AbortSignal;
};

export type HarnessImageOutput = {
    data: Uint8Array;
    media_type: string;
};

/**
 * A still image a video starts or ends on (`first_frame`, `last_frame`),
 * or one it only follows for its look and content (`reference`).
 */
export type HarnessVideoImage = {
    /**
     * An https or `data:` URL.
     */
    url: string;
    role: "first_frame" | "last_frame" | "reference";
};

export type HarnessVideoParams = {
    candidate: HarnessCandidate;
    prompt: string;
    /**
     * Seconds, when the model takes one.
     */
    duration?: number;
    /**
     * e.g. `720p`, `1080p`.
     */
    resolution?: string;
    /**
     * e.g. `16:9`, `9:16`.
     */
    aspect_ratio?: string;
    images?: HarnessVideoImage[];
    /**
     * Videos to change: https or `data:` URLs.
     */
    videos?: string[];
    /**
     * Whether the video gets sound, for models that make it.
     */
    audio?: boolean;
    signal: AbortSignal;
};

export type HarnessVideoOutput = {
    data: Uint8Array;
    media_type: string;
};

export type HarnessEmbedParams = {
    candidate: HarnessCandidate;
    /**
     * The texts to embed, in order. Their vectors come back in the same
     * order, at whatever width the model produces (the caller fits them
     * to `AppData.EmbeddingDimensions`).
     */
    input: string[];
    /**
     * What the text is for. Asymmetric models (NVIDIA's Nemotron ones, for
     * one) embed a passage and a query differently, and say which through
     * `input_type`; the wrong one costs a lot of retrieval accuracy.
     */
    purpose: "query" | "passage";
    signal: AbortSignal;
};

export type HarnessEmbedResult = {
    vectors: number[][];
    /**
     * The provider's usage, when it reports it.
     */
    usage?: HarnessUsage;
};

/**
 * How the harness talks to one kind of provider. Every call takes the
 * candidate it runs on and an abort signal.
 */
export type HarnessAdapter = {
    chat: (params: HarnessChatParams) => Promise<HarnessChatResult>;
    /**
     * `usage` when the provider says how many tokens it heard, which
     * OpenAI-style speech-to-text endpoints do only sometimes.
     */
    transcribe: (params: HarnessTranscribeParams) => Promise<{
        text: string;
        usage?: HarnessUsage;
    }>;
    speak: (params: HarnessSpeakParams) => Promise<HarnessAudioStream>;
    /**
     * Image models report what they made rather than how many tokens it
     * took, so `usage` is only whatever the provider volunteers.
     */
    generateImage: (
        params: HarnessImageParams,
    ) => Promise<{ images: HarnessImageOutput[]; usage?: HarnessUsage }>;
    /**
     * A video is a job at the provider: asked for, waited on, downloaded.
     * Video models bill per second of video, so `usage` is only the cost
     * a provider reports.
     */
    generateVideo: (
        params: HarnessVideoParams,
    ) => Promise<{ videos: HarnessVideoOutput[]; usage?: HarnessUsage }>;
    embed: (params: HarnessEmbedParams) => Promise<HarnessEmbedResult>;
    listModels: (params: {
        provider: HarnessProviderConfig;
        signal?: AbortSignal;
    }) => Promise<HarnessCatalogModel[]>;
};

export type { HarnessKind };
