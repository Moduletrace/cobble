import type { HarnessMessage } from "../types";

/**
 * The tool each call id went to, for the note that replaces its result.
 */
export default function toolCallNames({ transcript }: { transcript: HarnessMessage[] }) {
    const names = new Map<string, string>();

    for (const message of transcript) {
        if (message.role != "assistant") continue;

        for (const call of message.tool_calls || []) names.set(call.id, call.name);
    }

    return names;
}
