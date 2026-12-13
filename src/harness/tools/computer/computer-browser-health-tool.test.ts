import { expect, test } from "bun:test";
import computerBrowserHealthTool from "./computer-browser-health-tool";

test("browser health reads both probes, including a partial outage, and omits unrelated data", async () => {
    for (const browser of [true, false]) {
        const server = Bun.serve({
            hostname: "127.0.0.1",
            port: 0,
            fetch(req) {
                if (new URL(req.url).pathname !== "/health") return new Response(null, { status: 404 });
                return Response.json({ browser, mcp: true, extra: "private" }, { status: browser ? 200 : 503 });
            },
        });
        try {
            const tool = computerBrowserHealthTool({ base_url: server.url.origin, token: "test" });
            expect(await tool.run({ args: {}, signal: AbortSignal.timeout(2000) })).toBe(JSON.stringify({ browser, mcp: true }));
        } finally {
            server.stop(true);
        }
    }
});
