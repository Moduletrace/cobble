import { expect, test } from "bun:test";
import { mcp } from "./live-fixtures";

test("the invoice MCP fixture requires a matching customer and returns a fresh reference", async () => {
    const signal = AbortSignal.timeout(3000);
    const code = crypto.randomUUID();
    const api = await mcp(false, code, "/tmp", signal);
    try {
        expect(api.tools.map(t => t.name)).toEqual(["find_invoice"]);
        const find = api.tools[0]!;
        await find.run({args:{customer:"Other"},signal});
        expect(api.success()).toBe(false);
        expect(await find.run({args:{customer:"Aster"},signal})).toContain(code);
        expect(api.success()).toBe(true);
    } finally {
        await api.close();
    }
});
