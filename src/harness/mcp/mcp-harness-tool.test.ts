import { describe, expect, test } from "bun:test";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import mcpHarnessTool from "./mcp-harness-tool";

const tool = { name: "browser_snapshot", description: "Looks at the page.", input_schema: {} };
const lost = "Streamable HTTP error: Error POSTing to endpoint: Session not found";

function fakeClient({ fail }: { fail: () => string | null }) {
    const client = {
        calls: 0,
        async callTool() {
            client.calls++;

            const error = fail();
            if (error) throw new Error(error);

            return { content: [{ type: "text", text: "The page." }] };
        },
    };

    return client;
}

describe("mcpHarnessTool", () => {
    test("reconnects once and makes the call again when the session is gone", async () => {
        const broken = fakeClient({ fail: () => lost });
        const fresh = fakeClient({ fail: () => null });
        let current = broken as unknown as Client;
        let reconnects = 0;

        const call = mcpHarnessTool({
            tool,
            client: async () => current,
            reconnect: async () => {
                reconnects++;
                current = fresh as unknown as Client;
            },
        });

        expect(await call.run({ args: {}, signal: new AbortController().signal })).toBe("The page.");
        expect(reconnects).toBe(1);
        expect(broken.calls).toBe(1);
        expect(fresh.calls).toBe(1);
    });

    test("a tool's own error is passed on without reconnecting", async () => {
        const broken = fakeClient({ fail: () => "Element not found: ref=e12" });
        let reconnects = 0;

        const call = mcpHarnessTool({
            tool,
            client: broken as unknown as Client,
            reconnect: async () => {
                reconnects++;
            },
        });

        await expect(call.run({ args: {}, signal: new AbortController().signal })).rejects.toThrow("Element not found");
        expect(reconnects).toBe(0);
        expect(broken.calls).toBe(1);
    });

    test("a bridge that is really down fails after one retry", async () => {
        const broken = fakeClient({ fail: () => lost });
        let reconnects = 0;

        const call = mcpHarnessTool({
            tool,
            client: broken as unknown as Client,
            reconnect: async () => {
                reconnects++;
            },
        });

        await expect(call.run({ args: {}, signal: new AbortController().signal })).rejects.toThrow("Session not found");
        expect(reconnects).toBe(1);
        expect(broken.calls).toBe(2);
    });
});

test("never replay browser actions on ambiguous timeouts or resets", async () => {
    for (const name of ["browser_click", "browser_tabs", "browser_file_upload", "browser_evaluate", "browser_type"]) {
        for (const error of ["ECONNRESET", "MCP error -32001: Request timed out"]) {
            const broken = fakeClient({ fail: () => error });
            const call = mcpHarnessTool({ tool: { ...tool, name }, client: broken as unknown as Client, reconnect: async () => {} });
            await expect(call.run({ args: { action: "close" }, signal: new AbortController().signal })).rejects.toThrow("may have taken effect");
            expect(broken.calls).toBe(1);
        }
    }
});

test("a read can recover when Playwright stalls after connecting", async () => {
    let calls = 0;
    const client = fakeClient({ fail: () => ++calls === 1 ? "async initializeServer: Timeout 30000ms exceeded" : null });
    const call = mcpHarnessTool({ tool, client: client as unknown as Client, reconnect: async () => {} });
    expect(await call.run({ args: {}, signal: new AbortController().signal })).toBe("The page.");
    expect(calls).toBe(2);
});
