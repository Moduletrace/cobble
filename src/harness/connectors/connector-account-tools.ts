import type { ConnectorAccountRecord, ConnectorRecord } from "@/src/types";
import mcpToolName from "@/src/utils/mcp-tool-name";
import type { HarnessTool } from "../types";
import type { ConnectorAccountExecutor } from "./connector-account-executor";

type Params = {
    connector: ConnectorRecord;
    /**
     * The account the tools run through. Null when the connector is offered
     * in a reply the user follows but has no working account yet: its tools
     * exist so the bot can ask, and calling one asks through
     * `onMissingAccount` instead of running.
     */
    account: ConnectorAccountRecord | null;
    /**
     * How a call runs through that account (`connectorAccountExecutor`).
     * Null exactly when `account` is.
     */
    executor: ConnectorAccountExecutor | null;
    onMissingAccount?: () => Promise<string>;
    /**
     * The app's slug, or `<app slug>-<account slug>` once the user has more
     * than one account for it: what the tools are named under.
     */
    namespace: string;
    /**
     * Names the run already uses: they win.
     */
    names: Set<string>;
};

/**
 * One connector account's tools, as `<namespace>__<tool>`, all deferred:
 * an app given to the bot directly, where every provider tool is a tool of
 * the run's own. An app reached through a router is named through
 * `connectors_search_tools` instead and kept out of the prompt.
 */
export default function connectorAccountTools({
    connector,
    account,
    executor,
    onMissingAccount,
    namespace,
    names,
}: Params): HarnessTool[] {
    const listed = connector.tools.filter((tool) => !connector.excluded_tools.includes(tool.name));
    const tools: HarnessTool[] = [];

    for (const tool of listed) {
        const name = mcpToolName({ slug: namespace, name: tool.name });

        if (names.has(name)) continue;

        names.add(name);
        tools.push({
            name,
            description: `${connector.name}${account ? ` (${account.label})` : ""}: ${tool.description || tool.name}`,
            parameters: tool.input_schema,
            deferred: true,
            run: async ({ args, signal }) => {
                if (!executor) {
                    throw new Error(
                        (await onMissingAccount?.()) ||
                            `No account is connected to ${connector.name}, so this didn't run. Connect one in Settings > Connectors.`,
                    );
                }

                return executor.call({ tool: tool.name, args, signal });
            },
        });
    }

    return tools;
}
