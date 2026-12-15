import type { HarnessProviderKind } from "@/src/dict/harness-provider-dict";
import type { HarnessContentPart, HarnessMessage } from "../../types";
import wireToolArguments from "./wire-tool-arguments";

type Params = {
    messages: HarnessMessage[];
    /**
     * Provider kind (`google`, `openrouter`, ...): provider-specific
     * extensions such as Google's `extra_content.google.thought_signature`
     * and OpenRouter's `reasoning_details` are only echoed to providers that
     * expect them, so cross-provider fallbacks never trip strict schemas.
     */
    kind?: HarnessProviderKind;
};

/**
 * Harness messages in the OpenAI chat completions format.
 */
export default function toWireMessages({ messages, kind }: Params) {
    const keep_extra_content = !kind || kind == "google" || kind == "openrouter" || kind == "custom";
    const keep_reasoning_details = !kind || kind == "openrouter" || kind == "custom";

    return messages.map((message) => {
        switch (message.role) {
            case "system":
                return { role: "system", content: message.content };

            case "user":
                return {
                    role: "user",
                    content:
                        typeof message.content == "string"
                            ? message.content
                            : message.content.map((part) =>
                                  toWirePart({ part }),
                              ),
                };

            case "assistant":
                return {
                    role: "assistant",
                    content: message.content,
                    ...(keep_reasoning_details && message.reasoning_details?.length
                        ? { reasoning_details: message.reasoning_details }
                        : {}),
                    ...(message.tool_calls?.length
                        ? {
                              tool_calls: message.tool_calls.map((call) => ({
                                  id: call.id,
                                  type: "function",
                                  function: {
                                      name: call.name,
                                      arguments: wireToolArguments({ text: call.arguments }),
                                  },
                                  ...(keep_extra_content && call.extra_content
                                      ? { extra_content: call.extra_content }
                                      : {}),
                              })),
                          }
                        : {}),
                };

            case "tool":
                return {
                    role: "tool",
                    tool_call_id: message.tool_call_id,
                    content: message.content,
                };
        }
    });
}

function toWirePart({ part }: { part: HarnessContentPart }) {
    switch (part.type) {
        case "text":
            return { type: "text", text: part.text };

        case "image":
            return { type: "image_url", image_url: { url: part.url } };

        case "audio":
            return {
                type: "input_audio",
                input_audio: { data: part.data, format: part.format },
            };

        case "video":
            return { type: "video_url", video_url: { url: part.url } };
    }
}
