import { describe, expect, test } from "bun:test";
import mcpOAuthRedirectUrl from "./mcp-oauth-redirect-url";

describe("mcpOAuthRedirectUrl", () => {
    test("uses the host and scheme the browser reached the app with", () => {
        const req = new Request("http://app:7227/api/admin/mcps/start-mcp-oauth", {
            headers: { "x-forwarded-host": "cobble.example.com", "x-forwarded-proto": "https" },
        });

        expect(mcpOAuthRedirectUrl({ req })).toBe("https://cobble.example.com/api/admin/mcps/oauth-callback");
    });

    test("falls back to the request's own address", () => {
        const req = new Request("http://localhost:7227/x");

        expect(mcpOAuthRedirectUrl({ req })).toBe("http://localhost:7227/api/admin/mcps/oauth-callback");
    });
});
