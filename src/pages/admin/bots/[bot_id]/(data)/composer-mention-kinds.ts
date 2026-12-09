/**
 * What the composer can mention, by the character that starts it: `@` a
 * bot or an attached file, `#` a workspace (each written as its ref,
 * `[bot:` + id, `[media:` + id). The char alone cannot tell a bot from a
 * file, so a mention also carries its kind (`mentionKind`).
 */
export const ComposerMentionKinds = {
    "@": "bot",
    "#": "workspace",
} as const;

export type ComposerMentionChar = keyof typeof ComposerMentionKinds;
/** The kinds the `@` menu splits between trigger characters. */
export type ComposerMentionKind = "bot" | "workspace" | "media";

/**
 * The trigger character of a kind.
 */
export function composerMentionChar({ kind }: { kind: ComposerMentionKind }): ComposerMentionChar {
    return kind == "workspace" ? "#" : "@";
}
