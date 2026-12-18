import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import ProviderForm from "./provider-form";
import HarnessProviderSelect from "./harness-provider-select";
import { HarnessProviderKinds } from "@/src/dict/harness-provider-dict";
import { ProviderIcon } from "@/src/components/general/provider-icon";

test("new providers start on the API tab, with the CLI tab beside it", () => {
    const html = renderToStaticMarkup(<ProviderForm cli_available onSaved={() => {}} onCancel={() => {}} />);
    expect(html).toContain('role="combobox"');
    expect(html).toContain("twui-input-wrapper");
    expect(html).toContain("twui-img");
    expect(html.indexOf('title="API"')).toBeLessThan(html.indexOf('title="CLI"'));
    expect(html).toContain('value="OpenRouter"');
    expect(html).toContain("API address");
    expect(html).not.toContain("Connect Claude Code");
});

test("an install without the companion offers only API providers", () => {
    const html = renderToStaticMarkup(<ProviderForm onSaved={() => {}} onCancel={() => {}} />);
    expect(html).not.toContain('title="CLI"');
    expect(html).not.toContain("Connect Claude Code");
    expect(html).toContain('value="OpenRouter"');
    expect(html).toContain("API address");
});

test("the model picker shows both tabs before focus and keeps the selected provider's name and brand", () => {
    const html = renderToStaticMarkup(<HarnessProviderSelect id="picker" provider_id={2}
        providers={[{ id: 1, name: "Account", kind: "codex" }, { id: 2, name: "Work", kind: "openai" }]}
        onChange={() => {}} />);
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('title="API"');
    expect(html).toContain('title="CLI"');
    expect(html).toContain('value="Work"');
    expect(html).toContain("/icons/providers/openai.svg");
});

test("all built-in brands have local SVGs", async () => {
    for (const entry of HarnessProviderKinds) {
        if (entry.value === "custom") continue;
        const html = renderToStaticMarkup(<ProviderIcon kind={entry.value} />);
        const path = html.match(/src="([^"]+)"/)?.[1];
        expect(path).toStartWith("/icons/providers/");
        expect(await Bun.file("public" + path).exists()).toBe(true);
    }
});
