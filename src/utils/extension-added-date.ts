type Params = {
    /**
     * When the extension reached the bot, in ms.
     */
    at: number;
};

/**
 * The day an extension reached a bot, as the prompt names it ("Dec 15,
 * 2026"). A day, never a relative time: the text stays the same from one
 * run to the next, so it never breaks the provider's prompt cache.
 */
export default function extensionAddedDate({ at }: Params) {
    return new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
