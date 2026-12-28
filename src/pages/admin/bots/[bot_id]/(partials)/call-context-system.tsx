import Stack from "@moduletrace/twui/layout/Stack";
import type { CallContextPart } from "@/src/types";
import systemPromptLayers from "../(utils)/system-prompt-layers";
import CallContextLayer from "./call-context-layer";
import MessageDetailsHeading from "./message-details-heading";

type Props = {
    parts: CallContextPart[];
};

/**
 * The system prompt a call was sent, one card per layer, so what came from
 * the user's memory, the workspace or the app shows at a glance.
 */
export default function CallContextSystem({ parts }: Props) {
    const layers = parts.flatMap((part) => systemPromptLayers({ text: part.text || "" }));

    if (!layers.length) return null;

    return (
        <>
            <MessageDetailsHeading>System prompt</MessageDetailsHeading>
            <Stack className="mt-1 w-full gap-3! items-stretch">
                {layers.map((layer, index) => (
                    <CallContextLayer key={index} {...layer} />
                ))}
            </Stack>
        </>
    );
}
