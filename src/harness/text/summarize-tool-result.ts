import { researchExcerpts } from "./research-excerpts";
import { researchReferences } from "./research-references";
import { AppData } from "@/src/data/app-data";
import isSummarizableTool from "../tools/summarizable-tool-names";
import summarizeText from "./summarize-text";

type Params = {
    name: string;
    /**
     * The call's arguments, so the summary knows what was asked for.
     */
    arguments: string;
    text: string;
    ok: boolean;
    unattended?: boolean;
    summarize?: typeof summarizeText;
    signal?: AbortSignal;
    bot_id?: number | string;
    workspace_id?: number | string | null;
};

/**
 * What a very long tool result becomes when the summarizing model (Settings
 * > Models) condenses it as it arrives, so the run never carries the bulk
 * in every later turn. Null (keep the result as it is) when the call
 * failed, the tool isn't one whose output may be condensed, the result is
 * shorter than `AppData.SummarizeIntakeMinChars`, or no summary could be
 * written.
 */
export default async function summarizeToolResult({
    name,
    arguments: call_arguments,
    text,
    ok,
    unattended = false,
    summarize = summarizeText,
    signal,
    bot_id,
    workspace_id,
}: Params): Promise<string | null> {
    if (!ok) return null;
    // Research connectors often return the entire page for every hit. Keep
    // source identifiers verbatim even when no summarizer is configured.
    if (unattended && /(?:^|__)(?:tavily_search|tavily_extract|web_search_exa|crawling_exa)$/.test(name) && text.length > 8000) {
        const sources = researchReferences({ text });
        const summary = await summarize({ text, focus: "Keep dates, claims, supporting quotes and their source URLs.", signal, bot_id, workspace_id });
        const body = summary && summary.length < 4000 ? summary : researchExcerpts({ text });
        const compact = "[Condensed research. Use a narrower query for omitted details.]\n" + body + "\n" + sources.filter(value => !body.includes(value)).join("\n");
        return compact.length < text.length ? compact : null;
    }
    if (!isSummarizableTool({ name })) return null;
    if (text.length < AppData.SummarizeIntakeMinChars) return null;

    const summary = await summarize({
        text,
        focus: `the output of a ${name} call with these arguments: ${call_arguments.slice(0, 400)}`,
        signal,
        bot_id,
        workspace_id,
    });

    if (!summary) return null;

    return `[Summarized: this ${name} output was ${text.length} characters, condensed by the summarizing model. Names, numbers, paths and errors are kept. For anything else, run the command again narrower (a filter, a line range, one file) so the exact text comes back.]\n\n${summary}`;
}
