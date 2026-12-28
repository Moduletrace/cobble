import { describe, expect, test } from "bun:test";
import { AgentConfig } from "./config";
import createPhoneScreen from "./create-phone-screen";
import type { WindowBounds } from "./size-browser-windows";

const Phone = { width: 625, height: 1250 };
const Desktop = new Map<number, WindowBounds>([[1, { left: 0, top: 0, width: 1536, height: 864 }]]);

function setup({ fail_first = false }: { fail_first?: boolean } = {}) {
    const calls: { size: { width: number; height: number }; windows?: Map<number, WindowBounds> }[] = [];
    const screen = createPhoneScreen({
        unwatched_ms: 20,
        apply: async (params) => {
            calls.push(params);
            if (fail_first && calls.length == 1) throw new Error("no");
            return calls.length == 1 ? Desktop : new Map();
        },
    });

    return { calls, screen };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("createPhoneScreen", () => {
    test("goes back to the computer's size and its windows' own", async () => {
        const { calls, screen } = setup();

        screen.watch();
        expect(await screen.fit(Phone)).toBe(true);
        // Fitted again (the phone turned): the windows it goes back to stay
        // the first ones.
        await screen.fit({ width: 625, height: 700 });
        await screen.restore();

        expect(screen.fitted()).toBe(false);
        expect(calls.at(-1)).toEqual({ size: AgentConfig.Screen, windows: Desktop });
    });

    test("a browser tool call gets the screen back first, and keeps it", async () => {
        const { calls, screen } = setup();

        screen.watch();
        await screen.fit(Phone);

        const held = await screen.hold();

        expect(screen.fitted()).toBe(false);
        expect(calls.length).toBe(2);
        expect(await screen.fit(Phone)).toBe(false);

        held.done();
        held.done();
        expect(await screen.fit(Phone)).toBe(true);
    });

    test("goes back once nobody watches, and not when a view reconnects", async () => {
        const { screen } = setup();
        const first = screen.watch();

        await screen.fit(Phone);
        first.done();

        const second = screen.watch();

        await wait(50);
        expect(screen.fitted()).toBe(true);

        second.done();
        await wait(50);
        expect(screen.fitted()).toBe(false);
    });

    test("a fit that fails is still undone", async () => {
        const { calls, screen } = setup({ fail_first: true });

        await expect(screen.fit(Phone)).rejects.toThrow("no");
        await screen.restore();

        expect(screen.fitted()).toBe(false);
        expect(calls.at(-1)?.size).toEqual(AgentConfig.Screen);
    });

    test("restoring a screen that was never changed does nothing", async () => {
        const { calls, screen } = setup();

        await screen.restore();
        expect(calls.length).toBe(0);
    });
});
