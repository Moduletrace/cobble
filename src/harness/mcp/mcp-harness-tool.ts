import safeBrowserRead from "./safe-browser-read";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { AppData } from "@/src/data/app-data";
import type { HarnessTool } from "../types";
import isLostMcpSession from "./is-lost-mcp-session";
import mcpResultToText from "./mcp-result-to-text";

type Params = {
    /**
     * What the model calls it. Defaults to the server's name for it.
     */
    name?: string;
    /**
     * The tool as the server lists it.
     */
    tool: { name: string; description?: string; input_schema: Record<string, unknown> };
    /**
     * The connected client, or how to get it on the first call (and again
     * after `reconnect`).
     */
    client: Client | (() => Promise<Client>);
    /**
     * Closes the lost connection and drops it, so the next call connects
     * again: a server that restarts mid-run leaves every call failing with
     * `Session not found` for the rest of the run, and a long run outlives
     * one restart (`isLostMcpSession`).
     */
    reconnect?: () => Promise<void>;
    /**
     * What a reading of an image this tool returns should look for, for a
     * model that can't see it.
     */
    image_focus?: string;
    redact?: (text: string) => string;
};

/**
 * One MCP server tool as a harness tool. Arguments go to the server as the
 * model wrote them (the server checks them against its own schema);
 * results come back via `mcpResultToText`, the text redacted and images
 * (screenshots) handed back for the run to show the model, or have read
 * (and the reading redacted) for one that can't see.
 *
 * Browser actions can succeed even when a connection drops before the
 * response. Only known read operations are safe to retry automatically.
 */
export default function mcpHarnessTool({
    name,
    tool,
    client,
    reconnect,
    image_focus,
    redact = (text) => text,
}: Params): HarnessTool {
    const browser = tool.name.startsWith("browser_");
    const timeout = !browser ? AppData.McpToolTimeoutMs :
        ["browser_wait_for", "browser_file_upload", "browser_download"].includes(tool.name) ? 120_000 : 40_000;
    const call = async ({ args, signal }: { args: Record<string, unknown>; signal: AbortSignal }) => {
        const connected = typeof client == "function" ? await client() : client;

        const { text, images } = mcpResultToText({
            result: await connected.callTool({ name: tool.name, arguments: args }, undefined, {
                signal,
                timeout,
                resetTimeoutOnProgress: !browser,
            }),
        });

        if (!images.length) return redact(text);

        return {
            text: redact(text),
            images: images.map(({ data, mime_type }) => ({
                url: `data:${mime_type};base64,${data}`,
                focus: image_focus,
                redact,
            })),
        };
    };

    return {
        name: name || tool.name,
        description: tool.description || tool.name,
        parameters: tool.input_schema,
        run: async ({ args, signal }) => {
            try {
                return await call({ args, signal });
            } catch (error: unknown) {
                const text = messageOf(error);
                const stalled = browser && /Request timed out|initializeServer: Timeout|browserBackend\.callTool: Timeout|MCP error -32001/i.test(text);
                if (signal.aborted || !reconnect || !(stalled || isLostMcpSession({ text }))) throw redacted({ error, redact });

                await reconnect().catch(() => null);
                if (browser && !safeBrowserRead({ name: tool.name, args })) {
                    throw new Error(redact(text) + " The action may have taken effect. Check the current page before attempting it again.");
                }
                signal.throwIfAborted();

                try {
                    return await call({ args, signal });
                } catch (retry_error: unknown) {
                    throw redacted({ error: retry_error, redact });
                }
            }
        },
    };
}

function messageOf(error: unknown) {
    return error instanceof Error ? error.message : String(error);
}

/**
 * A tool error is handed to the model, so a secret the server echoed can't
 * ride along in it.
 */
function redacted({ error, redact }: { error: unknown; redact: (text: string) => string }) {
    if (error instanceof Error) error.message = redact(error.message);

    return error;
}
