import { expect, test } from "bun:test";
import changedHarnessSettings from "./changed-harness-settings";
import resetHarnessValue from "./reset-harness-value";

for (const inherit of [false, true]) {
    test(`reset clears only the selected section (inherit=${inherit})`, () => {
        const picked = {
            provider_id: 3, model_id: 7, enabled: false, fallback: false,
            voice: "alloy", params: { temperature: 0.3 }, sees_images: true,
            fallback_model_ids: [4, 5],
        };
        const saved = { text: picked, speech: picked };
        const form = { ...saved, speech: resetHarnessValue({ inherit }) };
        expect(changedHarnessSettings({ form, saved })).toEqual([{
            harness: "speech", inherit, model_id: null, provider_id: null,
            enabled: true, fallback: true, fallback_model_ids: [], sees_images: false,
        }]);
    });
}

test("resetting an inherited setting leaves the form clean", () => {
    const text = resetHarnessValue({ inherit: true });
    const saved = { text: { ...text, provider_id: 3, model_id: 7 } };
    expect(changedHarnessSettings({ form: { text }, saved })).toEqual([]);
});

test("a single non-default option enables reset even without a provider", () => {
    const text = resetHarnessValue({ inherit: false });
    for (const change of [
        { provider_id: 1 }, { model_id: 2 }, { fallback_model_ids: [3] },
        { params: { temperature: 0 } }, { sees_images: true }, { enabled: false },
        { fallback: false }, { voice: "alloy" },
    ]) {
        expect(changedHarnessSettings({
            saved: { text }, form: { text: { ...text, ...change } },
        })).toHaveLength(1);
    }
});
