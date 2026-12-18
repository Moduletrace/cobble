import closeBrowserClient from "./close-browser-client";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { AppData } from "@/src/data/app-data";
import { ComputerMcpExcludedTools, ComputerMcpPath } from "@/src/dict/computer-dict";
import ensureSshBrowser from "@/src/functions/backend/computers/ssh/ensure-ssh-browser";
import openSshTunnel, { type SshTunnel } from "@/src/functions/backend/computers/ssh/open-ssh-tunnel";
import type { SshTarget } from "@/src/functions/backend/db/computers/grab-computer-target";
import connectMcpServer from "../../mcp/connect-mcp-server";
import grabMcpTools from "../../mcp/grab-mcp-tools";
import type { HarnessTool } from "../../types";
import withSshBrowserOutputs from "./with-ssh-browser-outputs";

type Params = {
    computer: { ssh: SshTarget; computer_id: number };
    /**
     * The SSH user's home (`ensureSshHome`).
     */
    home: string;
    /**
     * Applied to every result: the computer's secrets and password fields.
     */
    redact: (text: string) => string;
    signal?: AbortSignal;
};

export type SshBrowserTools = {
    tools: HarnessTool[];
    /**
     * Why the browser couldn't be opened, when `tools` is empty.
     */
    error: string | null;
    close: () => Promise<void>;
};

/**
 * An SSH computer's browser as `browser_*` tools, like a Docker computer's:
 * the server's own browser on its virtual screen, with Playwright MCP
 * attached to it, started when they aren't running (`ensureSshBrowser`), and reached through an SSH tunnel kept open for the
 * run (`openSshTunnel`), naming the server's own loopback address since
 * that is the only `Host` it answers. A session it loses (Playwright MCP
 * restarted on the server) is connected again, starting it first. Never
 * throws: a browser that won't start leaves the run its shell and files,
 * with `error` saying why.
 */
export default async function openSshBrowserTools({ computer, home, redact, signal }: Params): Promise<SshBrowserTools> {
    const host = `127.0.0.1:${AppData.SshBrowserMcpPort}`;
    let tunnel: SshTunnel | null = null;
    const link: { client: Client | null; restart: boolean } = { client: null, restart: false };

    const close = async () => {
        await closeBrowserClient({ client: link.client });
        link.client = null;
        await tunnel?.close().catch(() => {});
        tunnel = null;
    };

    const connect = async () => {
        if (link.client) return link.client;

        if (link.restart) {
            await ensureSshBrowser({ computer, signal });
            link.restart = false;
        }

        if (!tunnel) {
            tunnel = await openSshTunnel({ computer, remote_port: AppData.SshBrowserMcpPort, signal });
        }

        link.client = await connectMcpServer({ url: `${tunnel.base_url}${ComputerMcpPath}`, host, signal });

        return link.client;
    };

    const reconnect = async () => {
        await close();
        link.restart = true;
    };

    try {
        await ensureSshBrowser({ computer, signal });

        const tools = await grabMcpTools({
            client: connect,
            reconnect,
            exclude: ComputerMcpExcludedTools,
            redact,
            image_focus: "This is a screenshot of a web page. Describe the page layout, text, buttons and form fields, and any errors or popups.",
        });

        return {
            tools: tools.map((tool) => withSshBrowserOutputs({ tool, computer, home })),
            error: null,
            close,
        };
    } catch (error: any) {
        await close();

        return { tools: [], error: error?.message || String(error), close: async () => {} };
    }
}
