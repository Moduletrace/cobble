import type { SystemPromptLayer } from "../(utils)/system-prompt-layers";
import CallContextCard from "./call-context-card";
import TraceBlock from "./trace-block";

/**
 * One layer of the system prompt (a memory, the workspace, the app's
 * rules), in a card of its own.
 */
export default function CallContextLayer({ title, text }: SystemPromptLayer) {
    return (
        <CallContextCard title={title} chars={text.length}>
            <TraceBlock text={text} />
        </CallContextCard>
    );
}
