import { useState } from "react";
import { sameHarnessValue } from "../(utils)/changed-harness-settings";
import resetHarnessValue from "../(utils)/reset-harness-value";
import { harnessFallbackTitle } from "@/src/dict/harness-dict";
import type { HarnessFormValue, HarnessModelOption, HarnessOverview } from "@/src/types";
import SettingsGroup from "../../(partials)/settings-group";
import harnessDefaultName from "../(utils)/harness-default-name";
import nextHarnessModelValue from "../(utils)/next-harness-model-value";
import nextHarnessProviderValue from "../(utils)/next-harness-provider-value";
import HarnessCurrentModel from "./harness-current-model";
import HarnessGuessedModelNote from "./harness-guessed-model-note";
import HarnessModelSelect from "./harness-model-select";
import HarnessOptionsCheckboxes from "./harness-options-checkboxes";
import HarnessParamsButton from "./harness-params-button";
import HarnessProviderSelect from "./harness-provider-select";
import HarnessReferenceModelNote from "./harness-reference-model-note";
import HarnessTextFallbacks from "./harness-text-fallbacks";
import HarnessVoiceControls from "./harness-voice-controls";
import HarnessWindowNote from "./harness-window-note";

type Props = {
    harness: HarnessOverview;
    value: HarnessFormValue;
    onChange: (value: HarnessFormValue) => void;
    /**
     * Image editing's current model, for the Image group's note about
     * reference images.
     */
    reference_model?: HarnessModelOption;
};

/**
 * One harness: its provider, its model, text fallback models,
 * automatic fallback options, and voice controls for speech.
 */
export default function HarnessSettingGroup({ harness, value, onChange, reference_model }: Props) {
    // Remount this section's uncontrolled model and voice inputs on reset.
    const [resetKey, setResetKey] = useState(0);
    const id = `harness-${harness.harness}`;
    const provider = harness.providers.find((p) => p.id == value.provider_id);
    const models = value.provider_id
        ? harness.models.filter((model) => model.provider_id == value.provider_id)
        : harness.models;
    const picked = models.find((model) => model.id == value.model_id);
    const on_bot_page = harness.default !== undefined;
    const resetValue = resetHarnessValue({ inherit: on_bot_page });
    /** The model this row's settings would show the user the truth about. */
    const shown = value.inherit ? harness.default?.current : picked || harness.current;
    const falls_back_title = harnessFallbackTitle({ harness: harness.harness });
    const default_name = harnessDefaultName({
        harness_default: harness.default,
        falls_back_title,
    });

    return (
        <SettingsGroup key={resetKey} title={harness.title} description={harness.description}>
            <HarnessProviderSelect
                id={`${id}-provider`}
                providers={harness.providers}
                reset={{
                    disabled: sameHarnessValue({ a: value, b: resetValue }),
                    title: `Reset ${harness.title.toLowerCase()} settings`,
                    onClick: () => {
                        onChange(resetValue);
                        setResetKey((key) => key + 1);
                    },
                }}
                provider_id={value.provider_id}
                inherit={value.inherit}
                inherit_title={on_bot_page ? `Same as the default (now ${default_name})` : undefined}
                onChange={(next) =>
                    onChange(
                        nextHarnessProviderValue({
                            value,
                            next,
                            picked_provider_id: picked?.provider_id,
                        }),
                    )
                }
            />
            {value.inherit ? null : (
                <HarnessModelSelect
                    key={value.provider_id || "any"}
                    id={`${id}-model`}
                    models={models}
                    model_id={value.model_id}
                    provider_name={provider?.name}
                    automatic={harness.automatic}
                    falls_back_title={falls_back_title}
                    onChange={(model_id) => onChange(nextHarnessModelValue({ value, model_id }))}
                />
            )}
            {harness.harness == "image" ? (
                <HarnessReferenceModelNote
                    model={shown}
                    reference_model={reference_model}
                />
            ) : null}
            <HarnessTextFallbacks id={id} harness={harness} value={value} onChange={onChange} />
            <HarnessCurrentModel
                harness={value.inherit && harness.default ? { ...harness, ...harness.default } : harness}
            />
            {harness.harness == "text" ? (
                <>
                    <HarnessWindowNote model={shown} />
                    <HarnessGuessedModelNote model={shown} />
                </>
            ) : null}
            <HarnessOptionsCheckboxes
                harness={harness}
                value={value}
                provider={provider}
                model={shown}
                falls_back_title={falls_back_title}
                onChange={onChange}
            />
            <HarnessParamsButton
                id={id}
                harness={harness.harness}
                inherit={value.inherit}
                model={picked || harness.current}
                params={value.params}
                onChange={(params) => onChange({ ...value, params })}
            />
            {!value.inherit && harness.harness == "speech" ? (
                <HarnessVoiceControls
                    id={id}
                    voices={(picked || harness.current)?.voices}
                    voice={value.voice}
                    model_id={picked?.id}
                    onChange={(voice) => onChange({ ...value, voice })}
                />
            ) : null}
        </SettingsGroup>
    );
}
