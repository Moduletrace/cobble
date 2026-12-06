export type RankableConnectorTool = {
    /**
     * The name the run calls it by: `<namespace>__<TOOL>`.
     */
    name: string;
    /**
     * The provider's own tool name, e.g. GMAIL_SEND_EMAIL.
     */
    tool: string;
    /**
     * The app's shown name and slug, e.g. Gmail and gmail.
     */
    app_name: string;
    app_slug: string;
    description: string;
};

type Params<T extends RankableConnectorTool> = {
    tools: T[];
    query: string;
    limit: number;
};

const StopWords = new Set(["a", "an", "the", "to", "of", "in", "on", "for", "and", "or", "my", "me", "with", "from", "by", "is", "it"]);

/**
 * A word's plain form, so "emails", "sending" and "sent" meet the tool's
 * "email" and "send".
 */
function stem({ word }: { word: string }) {
    if (word == "sent") return "send";
    if (word.length > 5 && word.endsWith("ing")) return word.slice(0, -3);
    if (word.length > 4 && word.endsWith("es") && !word.endsWith("ses")) return word.slice(0, -2);
    if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);

    return word;
}

function words({ text }: { text: string }) {
    return text
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length > 1 && !StopWords.has(word))
        .map((word) => stem({ word }));
}

/**
 * The connector tools that fit a plain-words query, best first, for
 * `connectors_search_tools`. Read from the tools the app already stored, so
 * a search costs no provider call and no action.
 *
 * A word scores most when it is a whole part of the tool's name
 * (`send` in GMAIL_SEND_EMAIL), then when it names the app, then when it is
 * only inside the name (`mail` in gmail) or the description. A tool that
 * matches every word of the query ranks above one that matches more often
 * but not all of them. An empty query lists the tools in their order.
 */
export default function rankConnectorTools<T extends RankableConnectorTool>({ tools, query, limit }: Params<T>): T[] {
    const terms = [...new Set(words({ text: query }))];

    if (!terms.length) return tools.slice(0, limit);

    const scored = tools.map((entry, index) => {
        const name_parts = new Set(words({ text: entry.tool }));
        const app_parts = new Set([...words({ text: entry.app_name }), ...words({ text: entry.app_slug })]);
        const name_text = `${entry.tool} ${entry.app_name} ${entry.app_slug}`.toLowerCase();
        const description_parts = new Set(words({ text: entry.description }));
        let score = 0;
        let matched = 0;

        for (const term of terms) {
            let term_score = 0;

            if (name_parts.has(term)) term_score = 4;
            else if (app_parts.has(term)) term_score = 3;
            else if (term.length > 2 && name_text.includes(term)) term_score = 2;

            if (description_parts.has(term)) term_score += 1;

            if (term_score > 0) matched += 1;

            score += term_score;
        }

        if (matched == terms.length) score += 3;

        return { entry, index, score, matched };
    });

    return scored
        .filter((item) => item.score > 0)
        .sort((a, b) => b.matched - a.matched || b.score - a.score || a.index - b.index)
        .slice(0, limit)
        .map((item) => item.entry);
}
