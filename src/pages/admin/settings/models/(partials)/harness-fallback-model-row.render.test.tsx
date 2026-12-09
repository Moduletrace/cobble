import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import HarnessFallbackModelRow from "./harness-fallback-model-row";

const row = (props: Parameters<typeof HarnessFallbackModelRow>[0]) =>
    renderToString(<HarnessFallbackModelRow {...props} />);

describe("HarnessFallbackModelRow", () => {
    test("offers both moves when given both", () => {
        const html = row({ name: "gpt-5", provider_name: "OpenAI", onRemove: () => {}, onMoveUp: () => {}, onMoveDown: () => {} });

        expect(html).toContain("Move gpt-5 up");
        expect(html).toContain("Move gpt-5 down");
        expect(html).toContain("Remove gpt-5");
        expect(html).not.toContain("disabled");
    });

    test("disables the move a backup at an end can't make", () => {
        const html = row({ name: "gpt-5", provider_name: "OpenAI", onRemove: () => {}, onMoveDown: () => {} });

        expect(html).toContain("Move gpt-5 up");
        expect(html).toContain("Move gpt-5 down");
        expect(html).toContain("disabled");
    });
});
