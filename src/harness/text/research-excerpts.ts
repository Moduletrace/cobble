// Prefer an excerpt of every hit over the beginning of just the first article.
export function researchExcerpts({ text }: { text: string }) {
    try {
        const { results } = JSON.parse(text);
        if (Array.isArray(results) && results.length && results.every(hit => hit && typeof hit === "object")) {
            const length = Math.max(100, Math.floor(3000 / results.length));
            return results.map(hit => [hit.title, hit.published_date ?? hit.publishedDate, hit.url,
                String(hit.content || hit.raw_content || hit.text || hit.highlights || "").slice(0, length)]
                .filter(Boolean).join(" ")).join("\n");
        }
    } catch { /* MCP may return plain text or a partial JSON document. */ }
    return text.slice(0, 2200) + "\n…\n" + text.slice(-1000);
}
