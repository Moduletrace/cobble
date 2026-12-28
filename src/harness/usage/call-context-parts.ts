import type { CallContextRole } from "@/src/dict/call-context-dict";
import type { HarnessContentPart, HarnessMessage, HarnessToolDefinition } from "../types";

/**
 * What a model call was sent, as its entry point knows it.
 */
export type HarnessCallContext = {
    messages: HarnessMessage[];
    tools?: HarnessToolDefinition[];
};

export type CallContextPartInput = {
    role: CallContextRole;
    name: string | null;
    text: string | null;
    /**
     * JSON of what isn't text (`CallContextPartData`).
     */
    data: string | null;
};

export type CallContextPartData = {
    tool_calls?: { name: string; arguments: string }[];
    /**
     * Reasoning the provider wants echoed back, in its readable form.
     */
    reasoning?: string;
    /**
     * A tool definition's JSON schema.
     */
    parameters?: Record<string, unknown>;
};

/**
 * A call's context as the parts it is stored in, in the order the model
 * reads them: the system prompt, the tools it was offered, then the
 * conversation. Media is named by type and size, never kept: a screenshot's
 * bytes would be most of the table.
 */
export default function callContextParts({ messages, tools = [] }: HarnessCallContext): CallContextPartInput[] {
    const tool_names = new Map<string, string>();
    const system: CallContextPartInput[] = [];
    const conversation: CallContextPartInput[] = [];

    for (const message of messages) {
        if (message.role == "system") {
            system.push({ role: "system", name: null, text: message.content, data: null });
            continue;
        }

        if (message.role == "tool") {
            conversation.push({
                role: "tool",
                name: tool_names.get(message.tool_call_id) || null,
                text: message.content,
                data: null,
            });
            continue;
        }

        if (message.role == "user") {
            conversation.push({ role: "user", name: null, text: contentText({ content: message.content }), data: null });
            continue;
        }

        for (const call of message.tool_calls || []) tool_names.set(call.id, call.name);

        const reasoning = reasoningText({ details: message.reasoning_details });
        const data: CallContextPartData = {
            ...(message.tool_calls?.length
                ? { tool_calls: message.tool_calls.map((call) => ({ name: call.name, arguments: call.arguments })) }
                : {}),
            ...(reasoning ? { reasoning } : {}),
        };

        conversation.push({
            role: "assistant",
            name: null,
            text: message.content,
            data: Object.keys(data).length ? JSON.stringify(data) : null,
        });
    }

    const definitions = tools.map(
        (tool): CallContextPartInput => ({
            role: "definition",
            name: tool.name,
            text: tool.description,
            data: JSON.stringify({ parameters: tool.parameters } satisfies CallContextPartData),
        }),
    );

    return [...system, ...definitions, ...conversation];
}

function contentText({ content }: { content: string | HarnessContentPart[] }) {
    if (typeof content == "string") return content;

    return content.map((part) => partText({ part })).join("\n\n");
}

function partText({ part }: { part: HarnessContentPart }) {
    if (part.type == "text") return part.text;

    const name = part.name ? ` "${part.name}"` : "";

    if (part.type == "audio") {
        return `[Audio${name}: ${part.format}, ${sizeLabel({ base64_chars: part.data.length })}]`;
    }

    return `[${part.type == "image" ? "Image" : "Video"}${name}: ${urlLabel({ url: part.url })}]`;
}

function urlLabel({ url }: { url: string }) {
    if (!url.startsWith("data:")) return url;

    const comma = url.indexOf(",");
    const type = url.slice(5, comma < 0 ? 5 : comma).split(";")[0] || "data";

    return `${type}, ${sizeLabel({ base64_chars: url.length - comma - 1 })}`;
}

function sizeLabel({ base64_chars }: { base64_chars: number }) {
    return `${Math.max(1, Math.round((base64_chars * 0.75) / 1024)).toLocaleString("en-US")} KB`;
}

/**
 * The readable part of a provider's reasoning blocks; signatures and
 * encrypted blocks have none.
 */
function reasoningText({ details }: { details?: unknown[] }) {
    return (details || [])
        .map((detail) => {
            const { text, summary } = (detail && typeof detail == "object" ? detail : {}) as {
                text?: unknown;
                summary?: unknown;
            };

            return typeof text == "string" ? text : typeof summary == "string" ? summary : "";
        })
        .filter(Boolean)
        .join("\n\n");
}
