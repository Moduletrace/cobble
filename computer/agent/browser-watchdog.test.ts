import { expect, test } from "bun:test";
import { recoveryPolicy } from "./recovery-policy";

test("isolated failures do not restart a working browser", () => {
    const next = recoveryPolicy();
    expect(next({ browser_ok: false, bridge_ok: false })).toBeUndefined();
    expect(next({ browser_ok: true, bridge_ok: true })).toBeUndefined();
    expect(next({ browser_ok: true, bridge_ok: false })).toBeUndefined();
    expect(next({ browser_ok: true, bridge_ok: false })).toBe("mcp");
    expect(next({ browser_ok: true, bridge_ok: true })).toBeUndefined();
});

test("tries the bridge before recovering a persistently hung Chrome", () => {
    const next = recoveryPolicy();
    expect(Array.from({ length: 5 }, () => next({ browser_ok: false, bridge_ok: true }))).toEqual([undefined, "mcp", undefined, "browser", undefined]);
});
