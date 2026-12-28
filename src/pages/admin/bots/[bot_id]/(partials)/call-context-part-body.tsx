import type { CallContextPart } from "@/src/types";
import type { CallContextPartView } from "../(utils)/call-context-part-view";
import CallContextToolCall from "./call-context-tool-call";
import TraceBlock from "./trace-block";

type Props = {
    role: CallContextPart["role"];
    view: CallContextPartView;
};

/**
 * What one part of a call's context held, word for word: the markdown stays
 * raw, since that is what the model read.
 */
export default function CallContextPartBody({ role, view }: Props) {
    return (
        <>
            {view.reasoning ? <TraceBlock label="Its earlier reasoning" text={view.reasoning} /> : null}
            {view.text ? <TraceBlock kind={role == "tool" ? "code" : "text"} text={view.text} /> : null}
            {view.tool_calls.map((call, index) => (
                <CallContextToolCall key={index} {...call} />
            ))}
            {view.parameters ? <TraceBlock label="Parameters" kind="code" text={view.parameters} /> : null}
        </>
    );
}
