export type UnresponsiveTab = {
    url: string;
    title: string;
};

type Params = {
    /**
     * The `browser_tabs` list result.
     */
    text: string;
    tabs: UnresponsiveTab[];
};

/**
 * What a `browser_tabs` list leaves out: tabs that don't answer a script
 * (crashed, or stuck). Playwright MCP shows a crash only for a tab it was
 * attached to when it happened, and a tab it already marks `[crashed]` is
 * not named twice. Empty when nothing is left to say.
 */
export default function unresponsiveTabsNote({ text, tabs }: Params) {
    const left = tabs.filter((tab) => !text.split("\n").some((line) => line.includes("[crashed]") && line.includes(`(${tab.url})`)));

    if (left.length == 0) return "";

    const lines = left.map((tab) => `- ${tab.title ? `[${tab.title}]` : "[]"}(${tab.url})`);

    return [
        "### Tabs not responding",
        "These open tabs did not answer a script within two seconds (crashed or stuck), so browser_tabs may not list them. Close them with browser_tabs or open the page again in a new tab.",
        ...lines,
    ].join("\n");
}
