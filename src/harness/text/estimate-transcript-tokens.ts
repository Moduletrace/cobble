import type { HarnessMessage } from "../types";

/**
 * Rough characters per token, on the low side so the estimate errs high.
 */
export const CharsPerToken = 3;
/**
 * What an image or audio part is counted as, in tokens.
 */
const MediaTokens = 1500;

export function estimateTokens({ text }: { text: string }) {
    return Math.ceil(text.length / CharsPerToken);
}

/**
 * One message's estimated tokens: its text, its media parts and the calls
 * it made.
 */
export function messageTokens({ message }: { message: HarnessMessage }) {
    let tokens = 4;

    if (typeof message.content == "string") {
        tokens += estimateTokens({ text: message.content });
    } else if (Array.isArray(message.content)) {
        for (const part of message.content) {
            tokens += part.type == "text" ? estimateTokens({ text: part.text }) : MediaTokens;
        }
    }

    if (message.role == "assistant" && message.tool_calls) {
        for (const call of message.tool_calls) {
            tokens += estimateTokens({ text: call.name + call.arguments });
        }
    }

    return tokens;
}
