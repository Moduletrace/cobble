/**
 * What a part of a model call's context is (`harness_call_context_parts`),
 * by the role the model read it under. A `definition` is a tool the call
 * was offered, sent beside the messages.
 */
export const CallContextRoles = [
    { title: "System prompt", value: "system" },
    { title: "User", value: "user" },
    { title: "Bot", value: "assistant" },
    { title: "Tool answer", value: "tool" },
    { title: "Tool definition", value: "definition" },
] as const;

export type CallContextRole = (typeof CallContextRoles)[number]["value"];
