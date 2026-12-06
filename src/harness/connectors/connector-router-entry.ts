import type { ConnectorAccountRecord, ConnectorRecord, McpToolInfo } from "@/src/types";
import type { ConnectorAccountExecutor } from "./connector-account-executor";

/**
 * One tool of one connector account, as the router knows it: the name the
 * run calls it by (`<namespace>__<TOOL>`), the provider's own tool, and how
 * it runs. An app offered without a working account (a reply the user
 * follows) has entries with no executor: running one asks them to connect.
 */
export type ConnectorRouterEntry = {
    name: string;
    tool: McpToolInfo;
    connector: ConnectorRecord;
    account: ConnectorAccountRecord | null;
    /**
     * Whose account it is, when it isn't the run's own user's.
     */
    owner_name?: string;
    /**
     * The tools' shared prefix, `gmail` or `gmail-work`.
     */
    namespace: string;
    executor: ConnectorAccountExecutor | null;
    onMissingAccount?: () => Promise<string>;
};
