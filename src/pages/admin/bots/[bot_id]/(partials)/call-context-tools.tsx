import { useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Stack from "@moduletrace/twui/layout/Stack";
import type { CallContextPart } from "@/src/types";
import CallContextPartRow from "./call-context-part-row";
import MessageDetailsHeading from "./message-details-heading";

type Props = {
    parts: CallContextPart[];
};

/**
 * The tools a call was offered, closed until asked for: a run is offered
 * dozens, which would push the conversation out of reach.
 */
export default function CallContextTools({ parts }: Props) {
    const [open, set_open] = useState(false);

    if (!parts.length) return null;

    return (
        <>
            <MessageDetailsHeading>Tools offered</MessageDetailsHeading>
            <Row className="w-full items-center">
                <Button
                    title={open ? "Hide the tools offered" : "Show the tools offered"}
                    type="button"
                    variant="ghost"
                    color="gray"
                    size="smaller"
                    aria-expanded={open}
                    onClick={() => set_open((shown) => !shown)}
                >
                    {open ? "Hide" : `Show all ${parts.length.toLocaleString()}`}
                </Button>
            </Row>
            {open ? (
                <Stack className="mt-1 w-full gap-3! items-stretch">
                    {parts.map((part, index) => (
                        <CallContextPartRow key={index} part={part} />
                    ))}
                </Stack>
            ) : null}
        </>
    );
}
