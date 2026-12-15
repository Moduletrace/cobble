import { describe, expect, test } from "bun:test";
import recentExtensionLines from "./recent-extension-lines";

const day = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 15, 12);

describe("recentExtensionLines", () => {
    test("names what arrived lately, newest first, and leaves the rest out", () => {
        const lines = recentExtensionLines({
            servers: [
                { name: "Figma", slug: "figma", added_at: now - day },
                { name: "Old server", slug: "old", added_at: now - 40 * day },
            ],
            tools: [
                { name: "render_gsap", added_at: now - 3 * day },
                { name: "undated", added_at: null },
            ],
            now,
        });

        expect(lines).toEqual([
            "- Figma (MCP server, tools figma__*, added Dec 14, 2026)",
            "- render_gsap (tool, added Dec 12, 2026)",
        ]);
    });
});
