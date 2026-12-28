import Span from "@moduletrace/twui/layout/Span";
import type { MessageCallContext } from "@/src/types";
import CallContextConversation from "./call-context-conversation";
import CallContextSystem from "./call-context-system";
import CallContextTools from "./call-context-tools";

type Props = {
    /**
     * Undefined while it is being read.
     */
    context?: MessageCallContext;
    error?: string;
};

/**
 * Everything one model call was sent, in the order the model read it: the
 * system prompt, the tools it was offered, then the conversation with every
 * earlier turn and tool answer.
 */
export default function CallContextTab({ context, error }: Props) {
    if (!context?.parts.length) {
        return (
            <Span className="text-[13px] leading-[18px] text-ink-secondary">
                {context
                    ? "No context was kept for this call. It was made before contexts were kept, its run made too many calls to keep them all, or it was deleted with the run's logs."
                    : error || "Loading the context..."}
            </Span>
        );
    }

    const { parts } = context;
    const system = parts.filter((part) => part.role == "system");
    const tools = parts.filter((part) => part.role == "definition");
    const conversation = parts.filter((part) => part.role != "system" && part.role != "definition");

    return (
        <>
            <Span className="text-[13px] leading-[18px] text-ink-secondary">
                Everything this call was sent, as the model read it. Secret values show as their key, and images, audio
                and video by name and size.
            </Span>
            <CallContextSystem parts={system} />
            <CallContextTools parts={tools} />
            <CallContextConversation parts={conversation} />
        </>
    );
}
