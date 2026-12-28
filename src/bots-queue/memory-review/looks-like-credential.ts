/**
 * Whether a line reads as carrying a credential nobody saved as an env: a
 * known key shape, or a value given for a password, key or token. The
 * review's prompt already leaves them out; a memory is in every prompt
 * after it, so a line this wrongly refuses costs less than one it misses.
 */
const Patterns = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /\b(?:sk|pk|rk)[-_][A-Za-z0-9_-]{16,}/,
    /\b(?:gh[pousr]_|github_pat_|glpat-|xox[abprs]-|ak_)[A-Za-z0-9_-]{10,}/,
    /\bAKIA[0-9A-Z]{16}\b/,
    /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
    /\b(?:password|passcode|passphrase|pin|api[ _-]?key|secret|token)\b["'`*]*\s*(?:is|are|=|:)\s*\S+/i,
];

export default function looksLikeCredential({ text }: { text: string }) {
    return Patterns.some((pattern) => pattern.test(text));
}
