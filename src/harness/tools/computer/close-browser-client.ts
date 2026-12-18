import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

/** Closing the SDK client alone only aborts its event stream. Release the
 * Playwright session too, without waiting on a dead bridge indefinitely. */
export default async function closeBrowserClient({ client }: { client: Client | null }) {
    if (!client) return;
    const transport = client.transport;
    try {
        if (transport instanceof StreamableHTTPClientTransport) {
            await Promise.race([transport.terminateSession().catch(() => {}), Bun.sleep(1500)]);
        }
    } finally {
        await client.close().catch(() => {});
    }
}
