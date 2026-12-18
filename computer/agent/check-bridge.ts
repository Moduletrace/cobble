export async function checkBridge({ port }: { port: number }) {
    const url = "http://127.0.0.1:" + port + "/mcp";
    const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
        signal: AbortSignal.timeout(4000),
        body: JSON.stringify({
            jsonrpc: "2.0", id: 1, method: "initialize",
            params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "health", version: "1" } },
        }),
    });
    try {
        return response.ok && (await response.text()).includes('"protocolVersion"');
    } finally {
        const session = response.headers.get("mcp-session-id");
        if (session) await fetch(url, {
            method: "DELETE", headers: { "mcp-session-id": session }, signal: AbortSignal.timeout(1500),
        }).then(res => res.body?.cancel()).catch(() => {});
    }
}
