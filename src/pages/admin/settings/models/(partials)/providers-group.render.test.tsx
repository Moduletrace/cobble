import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { PublicHarnessProvider } from "@/src/types";
import ProvidersGroup from "./providers-group";
import ProviderForm from "./provider-form";

const claude: PublicHarnessProvider = {
    id: 21, kind: "claude-code", name: "Team Claude", enabled: true,
    base_url: "", has_key: false, has_env_key: false, needs_key: false,
};

function render(count: number, previewLimit?: number, extra: PublicHarnessProvider[] = []) {
    const providers = Array.from({ length: count }, (_, index): PublicHarnessProvider => ({
        id: index + 1,
        kind: "custom",
        name: `Example ${index + 1}`,
        enabled: true,
        base_url: "",
        has_key: false,
        has_env_key: false,
        needs_key: false,
    }));
    providers.push(...extra);
    return renderToStaticMarkup(<ProvidersGroup providers={providers} previewLimit={previewLimit} onChanged={() => {}} />);
}

test("the Models preview shows five API providers and offers the full list only when needed", () => {
    expect(render(5, 5)).not.toContain("View all API providers");
    const html = render(6, 5);
    expect(html).toContain("API providers");
    expect(html).not.toContain("CLI accounts");
    expect(html).toContain("Edit Example 5");
    expect(html).not.toContain("Edit Example 6");
    expect(html).toContain("View all API providers (6)");
    expect(html).toContain("Add a provider");
});

test("guided setup keeps the complete list", () => {
    expect(render(6)).toContain("Edit Example 6");
    expect(render(6)).not.toContain("View all API providers");
});

test("CLI accounts get a section of their own above the API providers, every one shown", () => {
    const accounts = Array.from({ length: 6 }, (_, index) => ({ ...claude, id: 30 + index, name: `Claude ${index + 1}` }));
    const html = render(6, 5, accounts);
    expect(html.indexOf("CLI accounts")).toBeLessThan(html.indexOf("API providers"));
    expect(html.indexOf("Edit Claude 6")).toBeLessThan(html.indexOf("API providers"));
    expect(html.indexOf("API providers")).toBeLessThan(html.indexOf("Edit Example 1"));
    expect(html).toContain("Edit Example 5");
    expect(html).not.toContain("Edit Example 6");
    expect(html).toContain("View all API providers (6)");
    expect(render(5, 5, [claude])).not.toContain("View all API providers");
});

test("Add offers another account of a CLI already added, and Edit keeps the saved provider", () => {
    const props = { cli_available: true, onSaved: () => {}, onCancel: () => {} };
    const add = renderToStaticMarkup(<ProviderForm {...props} />);
    expect(add).toContain("Connect Claude Code");
    expect(add).toContain("Name each account");
    const edit = renderToStaticMarkup(<ProviderForm {...props} provider={claude} />);
    expect(edit).toContain("Team Claude");
    expect(edit).toContain("Save provider");
    expect(edit).not.toContain('role="combobox"');
    expect(edit).not.toContain("API key");
});
