import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { AppData } from "@/src/data/app-data";
import type { ConnectorAccountRecord, ConnectorRecord } from "@/src/types";
import connectMcpServer from "../mcp/connect-mcp-server";
import mcpResultToText from "../mcp/mcp-result-to-text";
import type { HarnessToolOutput } from "../types";
import type { ConnectorProvider } from "./connector-provider";
import ensureConnectorEndpoint from "./ensure-connector-endpoint";
import expandPreviewResult from "./expand-preview-result";

type Params = {
    connector: ConnectorRecord;
    provider: ConnectorProvider;
    /**
     * The account's own owner: the provider session and the sign-in belong
     * to whoever connected it, even when another person's run uses it.
     */
    user_id: number;
    account: ConnectorAccountRecord;
    redact: (text: string) => string;
    /**
     * Counts one action against the run's cap, or throws saying what it is.
     */
    takeAction: () => void;
    signal?: AbortSignal;
};

export type ConnectorAccountExecutor = {
    /**
     * Runs one of the app's tools (its provider name, e.g. GMAIL_SEND_EMAIL)
     * through this account, as one action.
     */
    call: (params: { tool: string; args: Record<string, unknown>; signal: AbortSignal }) => Promise<HarnessToolOutput>;
    close: () => Promise<void>;
};

/**
 * How one connector account's tools are called, whatever the model sees of
 * them: its own tool per provider tool (`connectorAccountTools`), or the
 * router's `connectors_execute` naming one.
 *
 * The endpoint is the account's MCP session (`ensureConnectorEndpoint`),
 * connected on the first call and closed with the run; a provider that
 * can't pin an account to a session runs the same tool over REST with the
 * account named in the call.
 */
export default function connectorAccountExecutor({
    connector,
    provider,
    user_id,
    account,
    redact,
    takeAction,
    signal,
}: Params): ConnectorAccountExecutor {
    let connection: Promise<Client> | undefined;

    const client = async () => {
        const endpoint = await ensureConnectorEndpoint({ connector, provider, user_id, account });

        if (endpoint.kind != "mcp") return null;

        connection ||= connectMcpServer({ url: endpoint.url, headers: endpoint.headers, signal }).catch((error: unknown) => {
            connection = undefined;
            throw error;
        });

        return connection;
    };

    const viaRest = ({ tool, args }: { tool: string; args: Record<string, unknown> }) =>
        provider.execute({ tool, args, account: account.provider_account_id, user_id });

    return {
        call: async ({ tool, args, signal: callSignal }) => {
            takeAction();

            try {
                const connected = await client();

                if (!connected) {
                    const result = await viaRest({ tool, args });

                    // Already the provider's REST answer, so there is no
                    // fuller call to ask for a cut result again.
                    return redact(
                        await expandPreviewResult({
                            text: typeof result == "string" ? result : JSON.stringify(result, null, 2),
                        }),
                    );
                }

                const { text, images } = mcpResultToText({
                    result: await connected.callTool({ name: tool, arguments: args }, undefined, {
                        signal: callSignal,
                        timeout: AppData.ConnectorToolTimeoutMs,
                        resetTimeoutOnProgress: true,
                    }),
                });

                // The MCP router answers a large result with a preview. The
                // provider's REST API returns the whole one, so a preview is
                // asked again there: one more action of the same tool,
                // counted as the one action this call made.
                const answer = redact(await expandPreviewResult({ text, retry: () => viaRest({ tool, args }) }));

                if (!images.length) return answer;

                return {
                    text: answer,
                    images: images.map(({ data, mime_type }) => ({
                        url: `data:${mime_type};base64,${data}`,
                        focus: `This came back from ${connector.name}. Describe what it shows and quote any text in it.`,
                        redact,
                    })),
                };
            } catch (error: unknown) {
                if (error instanceof Error) error.message = redact(error.message);
                throw error;
            }
        },
        close: async () => {
            if (!connection) return;

            await (await connection.catch(() => null))?.close().catch(() => {});
        },
    };
}
