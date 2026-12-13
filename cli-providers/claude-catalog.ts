import { claudeContextWindow, testedVersions } from "../packages/cli-provider-protocol";

/**
 * The Claude models this image's Claude Code (`testedVersions["claude-code"]`)
 * runs. Claude Code has no command that lists them, so the list ships with
 * the image and changes with the CLI it pins: a model newer than the CLI
 * can't run through it anyway. `CLAUDE_MODELS` replaces the list.
 *
 * `window` is the model's context window in tokens where it is known; a
 * slug without one runs at `claudeContextWindow`. The bare aliases stay so
 * a bot already set to `sonnet` keeps its model; what they resolve to is
 * the CLI's call, so they get the conservative window.
 */
export const ClaudeCatalogCliVersion = "2.1.346";

export const ClaudeCatalog: { slug: string; window?: number }[] = [
    { slug: "claude-fable-5-2", window: 1_000_000 },
    { slug: "claude-opus-5-5", window: 1_000_000 },
    { slug: "claude-opus-5-5[1m]", window: 1_000_000 },
    { slug: "claude-sonnet-5-5", window: 1_000_000 },
    { slug: "claude-sonnet-5-5[1m]", window: 1_000_000 },
    { slug: "claude-haiku-5-5", window: 1_000_000 },
    { slug: "claude-fable-5-1" },
    { slug: "claude-fable-5" },
    { slug: "claude-opus-5" },
    { slug: "claude-sonnet-5" },
    { slug: "claude-opus-4-8" },
    { slug: "claude-opus-4-7" },
    { slug: "claude-opus-4-6" },
    { slug: "claude-opus-4-5" },
    { slug: "claude-sonnet-4-6" },
    { slug: "claude-haiku-4-5" },
    { slug: "sonnet" },
    { slug: "opus" },
    { slug: "haiku" },
];

/**
 * The window a Claude slug runs at: the catalog's, else the conservative
 * default, so a slug added through `CLAUDE_MODELS` is never sized to the
 * 1,000,000 guess.
 */
export function claudeWindow(slug: string) {
    return ClaudeCatalog.find((entry) => entry.slug == slug)?.window ?? claudeContextWindow;
}

/** The default list, only while the image still pins the CLI it was written for. */
export function claudeDefaultModels() {
    return testedVersions["claude-code"] == ClaudeCatalogCliVersion
        ? ClaudeCatalog.map((entry) => entry.slug)
        : ["sonnet", "opus", "haiku"];
}
