/**
 * Model providers a super admin can plug in. CLI presets use the private companion socket.
 *
 * - `key_env`: environment variable used when no key is saved
 * - `catalog`: how its models are listed. `openrouter` gives modalities,
 *   tools support and prices; `openai-compatible` gives only ids, so
 *   capabilities are guessed from the names
 * - `local`: runs on the user's own hardware, so its models count as free
 * - `parameters`: the generation settings its models get when its own model
 *   list carries none (`HarnessParameters` keys). Empty for a provider whose
 *   catalog decides (OpenRouter) or whose host is checked instead (custom)
 * - `image_path`: image generation endpoint
 * - `image_edit_path`: where images made from reference images go. OpenRouter
 *   takes them on `image_path` (`input_references`); the others take a
 *   multipart upload at `/images/edits`
 * - `video_path`: where video jobs are asked for and checked on
 *   (`<video_path>/<id>`, its bytes at `<video_path>/<id>/content`).
 *   OpenRouter's takes JSON with images and videos to work from; the
 *   others are called the way OpenAI's (Sora) is: a multipart form with at
 *   most one image to start from and no videos
 */
export const HarnessProviderKinds = [
    {
        title: "OpenRouter",
        value: "openrouter",
        parameters: [],
        base_url: "https://openrouter.ai/api/v1",
        needs_key: true,
        key_env: "OPENROUTER_API_KEY",
        catalog: "openrouter",
        local: false,
        image_path: "/images",
        image_edit_path: "/images",
        video_path: "/videos",
    },
    {
        title: "OpenAI",
        value: "openai",
        parameters: ["temperature", "top_p", "frequency_penalty", "presence_penalty", "seed", "reasoning_effort"],
        base_url: "https://api.openai.com/v1",
        needs_key: true,
        key_env: "OPENAI_API_KEY",
        catalog: "openai-compatible",
        local: false,
        image_path: "/images/generations",
        image_edit_path: "/images/edits",
        video_path: "/videos",
    },
    {
        title: "Anthropic",
        value: "anthropic",
        parameters: ["temperature", "top_p", "top_k"],
        base_url: "https://api.anthropic.com/v1",
        needs_key: true,
        key_env: "ANTHROPIC_API_KEY",
        catalog: "openai-compatible",
        local: false,
        image_path: "/images/generations",
        image_edit_path: "/images/edits",
        video_path: "/videos",
    },
    {
        title: "Google Gemini",
        value: "google",
        parameters: ["temperature", "top_p", "top_k", "seed", "frequency_penalty", "presence_penalty"],
        base_url: "https://generativelanguage.googleapis.com/v1beta/openai",
        needs_key: true,
        key_env: "GEMINI_API_KEY",
        catalog: "openai-compatible",
        local: false,
        image_path: "/images/generations",
        image_edit_path: "/images/edits",
        video_path: "/videos",
    },
    {
        title: "DeepSeek",
        value: "deepseek",
        parameters: ["temperature", "top_p", "frequency_penalty", "presence_penalty"],
        base_url: "https://api.deepseek.com",
        needs_key: true,
        key_env: "DEEPSEEK_API_KEY",
        catalog: "openai-compatible",
        local: false,
        image_path: "/images/generations",
        image_edit_path: "/images/edits",
        video_path: "/videos",
    },
    {
        title: "Groq",
        value: "groq",
        parameters: ["temperature", "top_p", "top_k", "seed", "frequency_penalty", "presence_penalty", "reasoning_effort"],
        base_url: "https://api.groq.com/openai/v1",
        needs_key: true,
        key_env: "GROQ_API_KEY",
        catalog: "openai-compatible",
        local: false,
        image_path: "/images/generations",
        image_edit_path: "/images/edits",
        video_path: "/videos",
    },
    {
        title: "Mistral",
        value: "mistral",
        parameters: ["temperature", "top_p", "top_k", "seed", "frequency_penalty", "presence_penalty"],
        base_url: "https://api.mistral.ai/v1",
        needs_key: true,
        key_env: "MISTRAL_API_KEY",
        catalog: "openai-compatible",
        local: false,
        image_path: "/images/generations",
        image_edit_path: "/images/edits",
        video_path: "/videos",
    },
    {
        title: "xAI",
        value: "xai",
        parameters: ["temperature", "top_p", "presence_penalty", "frequency_penalty", "seed", "reasoning_effort"],
        base_url: "https://api.x.ai/v1",
        needs_key: true,
        key_env: "XAI_API_KEY",
        catalog: "openai-compatible",
        local: false,
        image_path: "/images/generations",
        image_edit_path: "/images/edits",
        video_path: "/videos",
    },
    {
        title: "Ollama",
        value: "ollama",
        parameters: ["temperature", "top_p", "top_k", "min_p", "repetition_penalty", "seed"],
        base_url: "http://localhost:11434/v1",
        needs_key: false,
        key_env: "",
        catalog: "openai-compatible",
        local: true,
        image_path: "/images/generations",
        image_edit_path: "/images/edits",
        video_path: "/videos",
    },
    {
        title: "Other (OpenAI-compatible)",
        value: "custom",
        parameters: [],
        base_url: "",
        needs_key: false,
        key_env: "",
        catalog: "openai-compatible",
        local: false,
        image_path: "/images/generations",
        image_edit_path: "/images/edits",
        video_path: "/videos",
    },
    {
        title: "Claude Code (CLI)",
        value: "claude-code",
        parameters: [],
        base_url: "",
        needs_key: false,
        key_env: "",
        catalog: "cli",
        local: false,
        image_path: "",
        image_edit_path: "",
        video_path: "",
    },
    {
        title: "OpenAI Codex (CLI)",
        value: "codex",
        parameters: [],
        base_url: "",
        needs_key: false,
        key_env: "",
        catalog: "cli",
        local: false,
        image_path: "",
        image_edit_path: "",
        video_path: "",
    },
    {
        title: "OpenCode (CLI)",
        value: "opencode",
        parameters: [],
        base_url: "",
        needs_key: false,
        key_env: "",
        catalog: "cli",
        local: false,
        image_path: "",
        image_edit_path: "",
        video_path: "",
    },
    {
        title: "Pi (CLI)",
        value: "pi",
        parameters: [],
        base_url: "",
        needs_key: false,
        key_env: "",
        catalog: "cli",
        local: false,
        image_path: "",
        image_edit_path: "",
        video_path: "",
    },
    {
        title: "Qwen Code (CLI)",
        value: "qwen-code",
        parameters: [],
        base_url: "",
        needs_key: false,
        key_env: "",
        catalog: "cli",
        local: false,
        image_path: "",
        image_edit_path: "",
        video_path: "",
    },
    {
        title: "MiniMax Code (CLI)",
        value: "minimax-code",
        parameters: [],
        base_url: "",
        needs_key: false,
        key_env: "",
        catalog: "cli",
        local: false,
        image_path: "",
        image_edit_path: "",
        video_path: "",
    },
    {
        title: "GitHub Copilot (CLI)",
        value: "copilot",
        parameters: [],
        base_url: "",
        needs_key: false,
        key_env: "",
        catalog: "cli",
        local: false,
        image_path: "",
        image_edit_path: "",
        video_path: "",
    },
    {
        title: "Google Antigravity (CLI)",
        value: "antigravity",
        parameters: [],
        base_url: "",
        needs_key: false,
        key_env: "",
        catalog: "cli",
        local: false,
        image_path: "",
        image_edit_path: "",
        video_path: "",
    },
] as const;

/** The CLIs the companion runs, each signed in with an account of its own. */
export const CliProviderKinds = ["claude-code", "codex", "opencode", "pi", "qwen-code", "minimax-code", "antigravity", "copilot"] as const;

export type CliProviderKind = (typeof CliProviderKinds)[number];

/** How the sign-in screen names each service in `services` (the protocol's list). */
export const CliServiceTitles: Record<string, string> = {
    opencode: "OpenCode's free models (no sign-in)",
    "github-copilot": "GitHub Copilot",
    openai: "ChatGPT Plus or Pro",
    "openai-codex": "ChatGPT Plus or Pro",
    "google-ai-ultra": "Google AI Ultra",
    global: "MiniMax (global)",
    cn: "MiniMax (China)",
};

/** A CLI's name without the "(CLI)" its preset carries. */
export function cliTitle(kind: CliProviderKind) {
    return HarnessProviderKinds.find((preset) => preset.value === kind)!.title.replace(" (CLI)", "");
}

/**
 * CLIs whose rows from before accounts may use the companion's default
 * login. Every other CLI signs each row in to a folder of its own.
 */
export const CliDefaultLoginKinds: readonly CliProviderKind[] = ["claude-code", "codex"];

export function isCliProvider(kind: unknown): kind is CliProviderKind {
    return CliProviderKinds.includes(kind as CliProviderKind);
}

export type HarnessProviderKind = (typeof HarnessProviderKinds)[number]["value"];

export type HarnessProviderPreset = (typeof HarnessProviderKinds)[number];

/**
 * Created on first run so the automatic free picks work out of the box.
 */
export const DefaultHarnessProviderKind: HarnessProviderKind = "openrouter";
