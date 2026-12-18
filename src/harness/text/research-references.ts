/** Preserve original references when a research result is condensed a second time. */
export function researchReferences({ text }: { text: string }) {
    return [...new Set(text.match(/https?:\/\/[^\s"<>\\]+|"(?:id|request_id|source_id)"\s*:\s*"[^"]+"/g) ?? [])];
}
