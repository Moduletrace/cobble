import type { CallContextPartData } from "@/src/harness/usage/call-context-parts";
import { CallContextRoles } from "@/src/dict/call-context-dict";
import type { CallContextPart } from "@/src/types";

export type CallContextPartView = {
    title: string;
    chars: number;
    text?: string;
    reasoning?: string;
    tool_calls: { name: string; arguments: string }[];
    /**
     * A tool definition's JSON schema, laid out to read.
     */
    parameters?: string;
};

/**
 * One part of a call's context as its tab shows it.
 */
export default function callContextPartView({ part }: { part: CallContextPart }): CallContextPartView {
    const data = readData({ data: part.data });
    const role = CallContextRoles.find((entry) => entry.value == part.role)?.title || part.role;

    return {
        title: part.role == "definition" ? part.name || role : part.name ? `${role}: ${part.name}` : role,
        chars: (part.text?.length || 0) + (part.data?.length || 0),
        text: part.text || undefined,
        reasoning: data.reasoning || undefined,
        tool_calls: data.tool_calls || [],
        parameters: data.parameters ? JSON.stringify(data.parameters, null, 2) : undefined,
    };
}

function readData({ data }: { data: string | null }): CallContextPartData {
    if (!data) return {};

    try {
        const parsed = JSON.parse(data);

        return parsed && typeof parsed == "object" ? (parsed as CallContextPartData) : {};
    } catch {
        return {};
    }
}
