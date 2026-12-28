import type { CallContextPart } from "@/src/types";
import callContextPartView from "../(utils)/call-context-part-view";
import CallContextCard from "./call-context-card";
import CallContextPartBody from "./call-context-part-body";

type Props = {
    part: CallContextPart;
};

/**
 * A tool definition a model call was sent, in a card of its own.
 */
export default function CallContextPartRow({ part }: Props) {
    const view = callContextPartView({ part });

    return (
        <CallContextCard title={view.title} chars={view.chars}>
            <CallContextPartBody role={part.role} view={view} />
        </CallContextCard>
    );
}
