import { useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import type { CallContextPart } from "@/src/types";
import callContextPartView from "../(utils)/call-context-part-view";
import CallContextCard from "./call-context-card";
import CallContextMessage from "./call-context-message";
import MessageDetailsHeading from "./message-details-heading";

type Props = {
    parts: CallContextPart[];
};

/**
 * The conversation a call was sent, in one card: its first message until
 * the rest is asked for, the way a long system prompt shows its start.
 */
export default function CallContextConversation({ parts }: Props) {
    const [open, set_open] = useState(false);

    if (!parts.length) return null;

    const count = `${parts.length.toLocaleString()} ${parts.length == 1 ? "message" : "messages"}`;
    const chars = parts.reduce((sum, part) => sum + callContextPartView({ part }).chars, 0);
    const shown = open ? parts : parts.slice(0, 1);

    return (
        <>
            <MessageDetailsHeading>Conversation</MessageDetailsHeading>
            <CallContextCard title={count} chars={chars}>
                {shown.map((part, index) => (
                    <CallContextMessage key={index} part={part} />
                ))}
                {parts.length > 1 ? (
                    <Row className="w-full items-center">
                        <Button
                            title={open ? "Show less of the conversation" : "Show the whole conversation"}
                            type="button"
                            variant="ghost"
                            color="gray"
                            size="smaller"
                            aria-expanded={open}
                            onClick={() => set_open((shown) => !shown)}
                        >
                            {open ? "Show less" : `Show all ${count}`}
                        </Button>
                    </Row>
                ) : null}
            </CallContextCard>
        </>
    );
}
