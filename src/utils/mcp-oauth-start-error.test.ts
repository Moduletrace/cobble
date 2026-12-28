import { describe, expect, test } from "bun:test";
import mcpOAuthStartError from "./mcp-oauth-start-error";

const redirect_url = "https://cobble.example.com/api/admin/mcps/oauth-callback";

describe("mcpOAuthStartError", () => {
    test("explains a callback the server hasn't approved, and names it", () => {
        const message = mcpOAuthStartError({ error: new Error("no redirect_uri is allowed"), redirect_url });

        expect(message).toContain("only accepts sign-ins from addresses it has approved");
        expect(message).toContain(redirect_url);
        expect(message).toContain("no redirect_uri is allowed");
        expect(message).toContain("Bearer token");
    });

    test("passes any other reason on as it is", () => {
        expect(mcpOAuthStartError({ error: new Error("fetch failed"), redirect_url })).toBe(
            "Couldn't start the sign-in: fetch failed",
        );
    });
});
