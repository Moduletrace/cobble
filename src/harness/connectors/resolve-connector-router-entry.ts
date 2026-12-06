import type { ConnectorRouterEntry } from "./connector-router-entry";

type Params = {
    entries: ConnectorRouterEntry[];
    /**
     * What the model named: the full `<namespace>__<TOOL>`, or the
     * provider's own name alone (GMAIL_SEND_EMAIL) when it left the
     * namespace off.
     */
    name: string;
};

export type ResolvedConnectorRouterEntry = { entry: ConnectorRouterEntry } | { problem: string };

/**
 * The tool a router call means, or what to tell the model when it can't be
 * told apart. A provider name alone is accepted when only one account has
 * that tool; with two accounts the model has to say which one, since
 * guessing would act on the wrong mailbox.
 */
export default function resolveConnectorRouterEntry({ entries, name }: Params): ResolvedConnectorRouterEntry {
    const wanted = name.trim();
    const exact = entries.find((entry) => entry.name == wanted);

    if (exact) return { entry: exact };

    const by_tool = entries.filter((entry) => entry.tool.name.toLowerCase() == wanted.toLowerCase());

    if (by_tool.length == 1) return { entry: by_tool[0]! };

    if (by_tool.length > 1) {
        return {
            problem: `"${wanted}" is in more than one account. Name the one you mean: ${by_tool.map((entry) => entry.name).join(", ")}.`,
        };
    }

    return {
        problem: `There is no connector tool called "${wanted}". Find the right one with connectors_search_tools and use the name it gives.`,
    };
}
