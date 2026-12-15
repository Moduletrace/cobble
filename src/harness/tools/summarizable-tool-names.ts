/**
 * Tools whose long output may be condensed by the summarizing model as it
 * arrives (`summarizeToolResult`): command output, which is mostly logs and
 * listings. Never a tool whose exact text is the point: a file read for an
 * edit, a page snapshot whose refs are clicked, a search's ids.
 */
export const SummarizableToolNames: readonly string[] = ["computer_bash"];

export default function isSummarizableTool({ name }: { name: string }) {
    return SummarizableToolNames.includes(name);
}
