import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { BotComputersContext } from "../(data)/bot-computers-context";
import ComposerTools from "./composer-tools";

type RenderProps = {
    has_browsers?: boolean;
    has_computer?: boolean;
};

function render({ has_browsers, has_computer }: RenderProps) {
    return renderToString(
        <BotComputersContext.Provider
            value={{
                computers: has_computer ? [{ id: 1, name: "Main computer" }] : [],
                changeAccess: async () => {},
                switchComputer: async () => {},
                openComputer: () => {},
                closeComputer: () => {},
            }}
        >
            <ComposerTools
                bot={{ id: 1, name: "Assistant" }}
                has_browsers={has_browsers}
                on_toggle_plan_mode={() => {}}
            />
        </BotComputersContext.Provider>,
    );
}

/**
 * The class list of the element a match sits in.
 */
function classesBefore({ html, text }: { html: string; text: string }) {
    const before = html.slice(0, html.indexOf(text));

    return [...before.matchAll(/class="([^"]*)"/g)].map((match) => match[1] || "");
}

describe("ComposerTools", () => {
    test("keeps the browser and the computer off a phone, behind the menu", () => {
        const html = render({ has_browsers: true, has_computer: true });

        expect(html).toContain('aria-label="More"');
        expect(
            classesBefore({ html, text: 'title="Your browsers' }).some((classes) =>
                classes.includes("hidden md:block"),
            ),
        ).toBe(true);

        const computer = html.match(/<button[^>]*aria-label="Open Main computer"[^>]*>/)?.[0];

        expect(computer).toContain("hidden");
        expect(computer).toContain("md:flex");
    });

    test("shows no menu when there is nothing to put in it", () => {
        const html = render({});

        expect(html).toContain("Plan");
        expect(html).not.toContain('aria-label="More"');
    });
});
