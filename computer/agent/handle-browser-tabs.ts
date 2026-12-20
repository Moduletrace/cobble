import type { IncomingMessage, ServerResponse } from "node:http";
import { AgentConfig } from "./config";
import findUnresponsiveTabs from "./find-unresponsive-tabs";
import openCdpConnection from "./open-cdp-connection";
import sendJson from "./send-json";

/**
 * How long a tab has to answer a trivial script before it counts as not
 * responding.
 */
const ProbeTimeoutMs = 2000;

/**
 * `GET /api/browser-tabs`: the open tabs that don't respond
 * (`findUnresponsiveTabs`), which the app adds to `browser_tabs`' list.
 */
export default async function handleBrowserTabs({ res }: { req: IncomingMessage; res: ServerResponse }) {
    try {
        const cdp = await openCdpConnection({ port: AgentConfig.CdpPort, timeout_ms: ProbeTimeoutMs });

        try {
            sendJson({ res, body: { unresponsive: await findUnresponsiveTabs({ cdp }) } });
        } finally {
            cdp.close();
        }
    } catch (error) {
        sendJson({ res, status: 503, body: { error: error instanceof Error ? error.message : "The browser did not answer." } });
    }
}
