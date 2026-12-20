import { describe, expect, test } from "bun:test";
import unresponsiveTabsNote from "./unresponsive-tabs-note";

describe("unresponsiveTabsNote", () => {
    test("is empty with nothing unresponsive", () => {
        expect(unresponsiveTabsNote({ text: "- 0: (current) [](about:blank)", tabs: [] })).toBe("");
    });

    test("names a tab the list does not mark", () => {
        const note = unresponsiveTabsNote({
            text: "- 0: (current) [](about:blank)",
            tabs: [{ url: "https://a.test/", title: "A" }],
        });

        expect(note).toContain("### Tabs not responding");
        expect(note).toContain("- [A](https://a.test/)");
    });

    test("leaves out a tab already marked crashed", () => {
        const text = "- 0: [](about:blank)\n- 1: [B](https://b.test/) [crashed]";

        expect(unresponsiveTabsNote({ text, tabs: [{ url: "https://b.test/", title: "B" }] })).toBe("");
    });
});
