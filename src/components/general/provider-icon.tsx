import Img from "@moduletrace/twui/layout/Img";
import { twMerge } from "tailwind-merge";
import { Layers, Server, Undo2 } from "lucide-react";

// Only local, known assets can be used, even for an administrator's custom name.
const marks: Record<string, string> = {
    "claude-code": "claudecode-color",
    codex: "codex-color",
    opencode: "opencode",
    pi: "pi",
    "qwen-code": "qwen-color",
    "minimax-code": "minimax-color",
    antigravity: "antigravity-color",
    copilot: "githubcopilot",
    openrouter: "openrouter",
    openai: "openai",
    anthropic: "anthropic",
    google: "gemini-color",
    deepseek: "deepseek-color",
    groq: "groq",
    mistral: "mistral-color",
    xai: "xai",
    ollama: "ollama",
};

export function ProviderIcon({
    kind,
    compact = false,
}: {
    kind?: string;
    compact?: boolean;
}) {
    const mark = kind && Object.hasOwn(marks, kind) && marks[kind];
    if (!mark) {
        const Icon =
            kind === "any" ? Layers : kind === "inherit" ? Undo2 : Server;
        return (
            <Icon
                size={compact ? 18 : 24}
                aria-hidden
                className="shrink-0 text-ink-secondary"
            />
        );
    }
    return (
        <Img
            imgErrComp={<Server size={compact ? 18 : 24} aria-hidden />}
            src={`/icons/providers/${mark}.svg`}
            alt=""
            size={compact ? 18 : 24}
            className={twMerge("size-5 shrink-0 object-contain", compact && "size-4", !mark.endsWith("-color") && "dark:invert")}
        />
    );
}
