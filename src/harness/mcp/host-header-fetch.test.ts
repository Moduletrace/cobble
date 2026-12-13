import { describe, expect, test } from "bun:test";
import hostHeaderFetch from "./host-header-fetch";

describe("hostHeaderFetch", () => {
    test("names the given host and keeps the other headers", async () => {
        const server = Bun.serve({
            port: 0,
            hostname: "127.0.0.1",
            fetch: (req) => new Response(`${req.headers.get("host")} ${req.headers.get("authorization")}`),
        });

        try {
            const fetch = hostHeaderFetch({ host: "127.0.0.1:8931" });
            const response = await fetch(`http://127.0.0.1:${server.port}/mcp`, { headers: { authorization: "Bearer x" } });

            expect(await response.text()).toBe("127.0.0.1:8931 Bearer x");
        } finally {
            server.stop(true);
        }
    });
});
