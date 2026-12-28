import type { RunLimit } from "@/src/utils/run-limit";

/**
 * Who and what a model call was for. Every harness call that reports its
 * usage is written down with this (`/api/auth/crud` no: `token_usages`),
 * so a message, a session, a bot or a provider can be totaled later.
 *
 * It is deliberately shaped slightly differently from the table's
 * columns: `user_id` is required here (a row without an owner can't be
 * shown or totaled for anyone), the rest are optional.
 */
export type HarnessUsageScope = {
    /**
     * Whose work it was: the user whose conversation the call ran for.
     */
    user_id?: number | string;
    bot_id?: number | string | null;
    workspace_id?: number | string | null;
    session_id?: number | string | null;
    /**
     * The queued job it ran for, when it ran for one.
     */
    job_id?: number | string | null;
    /**
     * The computer the job runs on, whose envs are secrets to cut out of
     * the call's kept context.
     */
    computer_id?: number | string | null;
    /**
     * The message it produced, for the ones that produce one.
     */
    message_id?: number | string | null;
};

/**
 * What the caller knows about the call beyond its scope: which harness
 * asked, and which candidate answered. Both are filled in by the call's
 * own entry point, never by the code that runs it.
 */
export type HarnessCallSettings = {
    duration_ms?: number;
    queue_ms?: number;
    retries?: number;
    /**
     * `pinned`: the model picked in the setting. `fallback`: one of its
     * fallback models. `auto`: an automatic pick.
     */
    model_source: "pinned" | "fallback" | "auto";
    /**
     * Whose setting the call used: the workspace's, the bot's own or the
     * install's default. Left out when the call overrode it.
     */
    settings_source?: "default" | "bot" | "workspace";
    /**
     * The generation settings sent, by their setting key
     * (`HarnessParameters`: `temperature`, `reasoning_effort`, ...).
     */
    params?: Record<string, number | string>;
    max_tokens?: number;
    /**
     * The voice asked for (speech).
     */
    voice?: string;
    /**
     * The candidates (`<provider id>:<slug>`) that failed before this one
     * answered, in the order they were tried.
     */
    fell_back_from?: string[];
    /**
     * The candidates ahead of this one passed over because they were
     * resting after an earlier failure, in order.
     */
    resting?: string[];
    /**
     * The bounds the run worked under: the steps it had, the prompt tokens
     * it may spend and the working context it sent per turn. Kept with the
     * call so a message read later still says which limit shaped it.
     */
    limits?: HarnessCallLimits;
};

/**
 * A run's own bounds on one call (`HarnessCallSettings.limits`). Null: the
 * run didn't say, so the number isn't known (not "unlimited");
 * `"unlimited"`: the run had no limit of that kind.
 */
export type HarnessCallLimits = {
    steps: RunLimit | null;
    run_tokens: RunLimit | null;
    context_tokens: RunLimit | null;
    /**
     * How much of the working context the app's own prompt spends before
     * the conversation: the system prompt and the tool definitions, resent
     * on every turn. A bot asked to explain why a run had room for so
     * little needs both halves, not just the total.
     */
    system_tokens?: number;
    tools_tokens?: number;
};

export type HarnessUsageCall = {
    harness: "text" | "vision" | "summarize" | "transcription" | "speech" | "image" | "image_edit" | "video" | "video_edit" | "video_reading" | "embedding";
    provider_id?: number;
    provider_name?: string;
    model_id?: number;
    model_slug?: string;
    prompt_tokens: number;
    /**
     * Of the prompt tokens, how many the provider served from its cache.
     */
    cached_tokens?: number;
    completion_tokens: number;
    cost?: number;
    settings?: HarnessCallSettings;
};

/**
 * A message's usage, as its thread shows it and as `token_usages` stores
 * it: what one answer cost, summed over its model calls.
 */
export type TokenUsageSummary = {
    prompt_tokens: number;
    /**
     * Of the prompt tokens, how many the providers served from their
     * cache. Left out when none were (or none said).
     */
    cached_tokens?: number;
    completion_tokens: number;
    total_tokens: number;
    /**
     * In USD, when the provider reported it.
     */
    cost?: number;
    /**
     * How many model calls it took.
     */
    calls: number;
    /**
     * Messages only: a model that answered text calls in place of the one
     * ahead of it (it failed or was resting), and how many calls it
     * answered so. Left out when every text call ran on the first choice.
     */
    fallback_model?: string;
    fallback_calls?: number;
};
