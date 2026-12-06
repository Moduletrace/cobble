import type { ConnectorAccountRecord, ConnectorRecord } from "@/src/types";
import type { ConnectorProvider } from "@/src/harness/connectors/connector-provider";
import grabConnectorActionsPerRun from "@/src/functions/backend/db/connectors/grab-connector-actions-per-run";
import grabRunConnectors from "@/src/functions/backend/db/connectors/grab-run-connectors";
import grabRunEnvs from "@/src/functions/backend/db/extensions/grab-run-envs";
import { ConnectorAccountSeparator, ConnectorConnectToolName, ConnectorSearchToolsToolName } from "@/src/dict/connector-dict";
import redactSecrets from "@/src/utils/redact-secrets";
import mcpToolName from "@/src/utils/mcp-tool-name";
import connectorAccountExecutor from "../../connectors/connector-account-executor";
import connectorAccountTools from "../../connectors/connector-account-tools";
import type { ConnectorRouterEntry } from "../../connectors/connector-router-entry";
import grabConnectorProvider from "@/src/functions/backend/db/connectors/grab-connector-provider";
import type { HarnessTool } from "../../types";
import connectorRouterTools from "./connector-router-tools";

type Params = {
    user_id: number | string;
    bot_id: number | string;
    workspace_id?: number | string | null;
    /**
     * Whether the user is waiting on this run's answer. Only then may a
     * connector the user has no account for offer its tools: calling one
     * asks them to connect, through the card under the reply. A task,
     * routine, hook call or crew request gets tools only for accounts that
     * already work.
     */
    attended?: boolean;
    /**
     * Names the run's other tools already use: they win.
     */
    taken?: string[];
    /**
     * Called when a tool of a connector without a working account is used,
     * in an attended run. It makes the connect request (reconnecting
     * `account` when the user's own sign-in lapsed) and returns the ref the
     * message must carry, or whatever should be said instead.
     */
    onMissingAccount?: (params: { connector: ConnectorRecord; account: ConnectorAccountRecord | null }) => Promise<string>;
    signal?: AbortSignal;
};

export type OpenBotConnectorSummary = {
    connector: ConnectorRecord;
    accounts: ConnectorAccountRecord[];
};

export type OpenBotConnectors = {
    tools: HarnessTool[];
    /**
     * For the run's prompt (`ConnectorsNote`): which accounts it can use
     * and how to reach them, one line each.
     */
    lines: string[];
    /**
     * The routers this run reaches, by name: their apps are reached through
     * the router's tools (`connectorRouterTools`). Empty when none.
     */
    routers: string[];
    /**
     * Whether any app was given directly, so its tools are deferred tools
     * of the run's own.
     */
    direct: boolean;
    connectors: OpenBotConnectorSummary[];
    close: () => Promise<void>;
};

/**
 * Why a connector's sign-in doesn't work right now, from the user's own
 * lapsed row (`grabRunConnectors`).
 */
function lapsedReason({ account }: { account: ConnectorAccountRecord | null }) {
    if (!account) return "no account connected";
    if (account.status == "pending") return `the sign-in "${account.label}" was never finished`;
    if (account.status == "expired") return `the account "${account.label}" needs reconnecting`;

    return `the account "${account.label}" is no longer at the provider and needs reconnecting`;
}

/**
 * The connectors one run reaches, each account's tools named under its own
 * namespace (`gmail__...` for a single account, `gmail-work__...` for one of
 * several).
 *
 * An app a router brings (`connector_routers`) is reached through a few
 * tools of the app's own that search, describe and run its tools, so its
 * prompt carries none of them; an app given to the bot directly makes every
 * provider tool a deferred tool of its own. Both run through the same
 * per-account executor, connected on the first call and closed with the
 * run, and share the run's action cap.
 */
export default async function openBotConnectors({
    user_id,
    bot_id,
    workspace_id,
    attended = false,
    taken = [],
    onMissingAccount,
    signal,
}: Params): Promise<OpenBotConnectors> {
    const runConnectors = await grabRunConnectors({ user_id, bot_id, workspace_id });
    const routers = [...new Set(runConnectors.flatMap((entry) => entry.routers))];

    if (!runConnectors.length) return { tools: [], lines: [], routers: [], direct: false, connectors: [], close: async () => {} };

    const envs = await grabRunEnvs({ bot_id, user_id, workspace_id });
    const secrets = envs.filter((env) => env.secret);
    const redact = (text: string) => redactSecrets({ text, secrets });
    const names = new Set(taken);
    const closers: (() => Promise<void>)[] = [];
    const lines: string[] = [];
    const entries: ConnectorRouterEntry[] = [];
    const connectable: { connector: ConnectorRecord; connect: () => Promise<string> }[] = [];
    const direct: HarnessTool[] = [];
    const cap = await grabConnectorActionsPerRun();
    const namespaces = new Set<string>();
    let actions = 0;

    /**
     * A tool namespace no other account of this run already holds, so two
     * accounts with the same label stay apart.
     */
    const freeNamespace = ({ base }: { base: string }) => {
        let candidate = base;
        let suffix = 2;

        while (namespaces.has(candidate) || [...names].some((name) => name.startsWith(`${candidate}__`))) {
            candidate = `${base}-${suffix}`;
            suffix += 1;
        }

        namespaces.add(candidate);
        return candidate;
    };

    const takeAction = () => {
        if (actions >= cap) {
            throw new Error(
                `This run has already taken ${cap} connector actions, so it can't take another. A provider bills per action; the super admin can raise the limit in Settings > General > Connectors ([setting:connectors:actions_per_run]).`,
            );
        }

        actions += 1;
    };

    /**
     * One account's tools (or, with no account, the app's tools that ask the
     * user to connect), as router entries or as tools of their own.
     */
    const addAccount = ({
        routed,
        connector,
        account,
        namespace,
        executor,
        missing,
    }: {
        routed: boolean;
        connector: ConnectorRecord;
        account: ConnectorAccountRecord | null;
        namespace: string;
        executor: ReturnType<typeof connectorAccountExecutor> | null;
        missing?: () => Promise<string>;
    }) => {
        const listed = connector.tools.filter((tool) => !connector.excluded_tools.includes(tool.name));
        const shared = Boolean(account && account.user_id != Number(user_id) && account.owner_name);

        if (!routed) {
            const built = connectorAccountTools({
                connector,
                account,
                executor,
                onMissingAccount: missing,
                namespace,
                names,
            });

            direct.push(...built);
            return built.length;
        }

        for (const tool of listed) {
            const name = mcpToolName({ slug: namespace, name: tool.name });

            if (names.has(name)) continue;

            names.add(name);
            entries.push({
                name,
                tool,
                connector,
                account,
                owner_name: shared ? account?.owner_name : undefined,
                namespace,
                executor,
                onMissingAccount: missing,
            });
        }

        return listed.length;
    };

    for (const { connector, accounts, lapsed, routers: via, picked } of runConnectors) {
        const routed = via.length > 0;
        const through = routed ? ` (through ${via.join(", ")})` : "";

        if (!connector.tools.length) {
            // Its tools were never read (a sync that failed, or one still to
            // come): say so rather than leave the app out without a word.
            lines.push(
                `${connector.name}: its tools haven't been read from the provider yet${connector.last_error ? ` (${connector.last_error.slice(0, 200)})` : ""}, so it can't be used in this run. A super admin can sync it in Settings > Connectors.`,
            );
            continue;
        }

        let provider: ConnectorProvider;

        try {
            provider = await grabConnectorProvider({ connector_id: connector.id });
        } catch (error: unknown) {
            lines.push(`${connector.name}: ${error instanceof Error ? error.message : String(error)}`);
            continue;
        }

        if (!accounts.length && picked) {
            // The router names its accounts: a new sign-in wouldn't be one of
            // them, so there is nothing to ask the user to connect.
            lines.push(
                `${connector.name}${through}: the account${lapsed ? ` "${lapsed.label}"` : "s"} this router uses ${lapsed ? "isn't" : "aren't"} connected right now, so its tools aren't available in this run. A super admin can reconnect it or change the router's accounts in Settings > Connectors.`,
            );
            continue;
        }

        if (!accounts.length) {
            const why = lapsedReason({ account: lapsed });

            if (attended && onMissingAccount) {
                const missing = () => onMissingAccount({ connector, account: lapsed });
                const namespace = freeNamespace({ base: connector.slug });

                addAccount({ routed, connector, account: null, namespace, executor: null, missing });
                if (routed) connectable.push({ connector, connect: missing });
                lines.push(
                    routed
                        ? `${connector.name}${through}: ${why} yet. When the request needs it, call ${ConnectorConnectToolName} with app "${connector.slug}": it puts a Connect card under your reply. Don't tell them to connect it in a sentence alone.`
                        : `${connector.name}: ${why} yet. Calling one of its tools (${namespace}__*) asks the user to connect one, through the card under your reply; don't tell them to connect it in a sentence alone.`,
                );

                continue;
            }

            lines.push(`${connector.name}: ${why}, so its tools aren't available in this run.`);

            continue;
        }

        for (const account of accounts) {
            const namespace = freeNamespace({
                base:
                    accounts.length > 1
                        ? `${connector.slug}${ConnectorAccountSeparator}${account.slug}`
                        : connector.slug,
            });
            const shared = account.user_id != Number(user_id) && Boolean(account.owner_name);
            const executor = connectorAccountExecutor({
                connector,
                provider,
                /**
                 * The account's own owner: the provider session and the
                 * sign-in belong to whoever connected it, even when another
                 * person's run is using it.
                 */
                user_id: account.user_id,
                account,
                redact,
                takeAction,
                signal,
            });
            const count = addAccount({ routed, connector, account, namespace, executor });

            if (!count) continue;

            closers.push(executor.close);

            const who = `${account.label}${shared ? `, ${account.owner_name}'s account` : ""}`;

            lines.push(
                routed
                    ? `${connector.name} (${who})${through}: ${count} tool${count == 1 ? "" : "s"} under ${namespace}__*, reached with connectors_search_tools.`
                    : `${connector.name} (${who}): call its tools as ${namespace}__*, listing ${count} tool${count == 1 ? "" : "s"} you load with load_tools first.`,
            );
        }
    }

    const router_tools =
        (entries.length || connectable.length) && !taken.includes(ConnectorSearchToolsToolName)
            ? connectorRouterTools({ entries, connectable }).filter((tool) => !taken.includes(tool.name))
            : [];

    return {
        tools: [...router_tools, ...direct],
        lines,
        routers: router_tools.length ? routers : [],
        direct: direct.length > 0,
        connectors: runConnectors,
        close: async () => {
            await Promise.all(closers.map(async (close) => close().catch(() => {})));
        },
    };
}
