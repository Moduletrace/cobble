import { useState } from "react";
import CliConnection from "./cli-connection";
import Form from "@moduletrace/twui/form/Form";
import Input from "@moduletrace/twui/form/Input";
import ProviderPicker from "./provider-picker";
import Checkbox from "@moduletrace/twui/form/Checkbox";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Stack from "@moduletrace/twui/layout/Stack";
import P from "@moduletrace/twui/layout/P";
import Span from "@moduletrace/twui/layout/Span";
import {
    isCliProvider,
    HarnessProviderKinds,
    type HarnessProviderKind,
} from "@/src/dict/harness-provider-dict";
import type { HarnessParameterKey } from "@/src/dict/harness-parameter-dict";
import providerParameterKeys from "@/src/harness/providers/provider-parameter-keys";
import HarnessProviderParameters from "./harness-provider-parameters";
import type {
    HarnessOverviewPayload,
    PublicHarnessProvider,
} from "@/src/types";
import { AppData } from "@/src/data/app-data";
import SettingsStatus from "../../(partials)/settings-status";
import postHarnessApi from "../(functions)/post-harness-api";

type Props = {
    /**
     * Edits this provider; adds one when not given.
     */
    provider?: PublicHarnessProvider;
    /**
     * The companion is configured: only then are CLI providers offered.
     */
    cli_available?: boolean;
    onSaved: (overview: HarnessOverviewPayload, msg: string) => void;
    onCancel: () => void;
};

/**
 * Adds or edits a provider. A saved key is never shown; typing a new one
 * replaces it.
 */
export default function ProviderForm(props: Props) {
    // The draft includes uncontrolled inputs, including the unsaved API key.
    const [revision, setRevision] = useState(0);
    return <ProviderDraft key={revision} {...props} onReset={() => setRevision((n) => n + 1)} />;
}

function ProviderDraft({ provider, cli_available = false, onSaved, onCancel, onReset }: Props & { onReset: () => void }) {
    // A CLI can be added more than once: each sign-in is an account of its own.
    const choices = HarnessProviderKinds.filter(({ value }) => !isCliProvider(value) || cli_available);
    const [kind, setKind] = useState<HarnessProviderKind>(
        provider?.kind ?? "openrouter",
    );
    const preset = HarnessProviderKinds.find((p) => p.value == kind)!;
    const [name, setName] = useState(provider?.name || "");
    const [base_url, setBaseUrl] = useState(provider?.base_url || "");
    const [api_key, setApiKey] = useState("");
    const [clear_key, setClearKey] = useState(false);
    const [context_length, setContextLength] = useState(
        provider?.context_length ? String(provider.context_length) : "",
    );
    /**
     * What the admin ticked. Null follows the preset, then the host, so a
     * custom provider pointed at Alibaba starts with its settings ticked.
     */
    const [chosen_parameters, setChosenParameters] = useState<
        HarnessParameterKey[] | null
    >(provider ? (provider.parameters ?? []) : null);
    const [enabled, setEnabled] = useState(provider?.enabled ?? true);
    /** The account a new CLI sign-in made, kept for a save tried again by hand. */
    const [cli_account, setCliAccount] = useState<string>();
    const [connecting, setConnecting] = useState(false);
    const [signedIn, setSignedIn] = useState(false);
    const needsSignIn = !provider && isCliProvider(kind) && !signedIn;
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>();

    const pristine = kind === "openrouter" && !name && !base_url && !api_key &&
        !context_length && chosen_parameters === null && enabled && !error;

    const id = `provider-${provider?.id || "new"}`;

    const parameters =
        chosen_parameters ??
        providerParameterKeys({
            kind,
            base_url: base_url || preset.base_url,
        }) ??
        [];

    const save = async (account: string | undefined = cli_account) => {
        setLoading(true);
        setError(undefined);

        const res = await postHarnessApi({
            path: "save-provider",
            body: {
                provider_id: provider?.id,
                kind,
                name,
                ...(isCliProvider(kind) ? (!provider && account ? { cli_account: account } : {}) : {
                    base_url,
                    api_key: api_key || undefined,
                    clear_key: clear_key || undefined,
                    context_length: Number(context_length) || 0,
                    parameters,
                }),
                enabled,
            },
        });

        setLoading(false);

        if (!res.success || !res.singleRes) {
            setError(res.msg || "Couldn't save the provider.");
            return;
        }

        onSaved(res.singleRes, res.msg || "Saved.");
    };

    const submit = async () => {
        if (loading || connecting || needsSignIn) return;
        if (
            !window.confirm(
                provider?.id
                    ? `Save ${provider.name || "this provider"}?`
                    : `Add ${name || "this provider"}?`,
            )
        )
            return;

        await save();
    };

    return (
        <Form className="w-full gap-4! items-stretch" onSubmit={submit}>
            {provider ? null : (
                <ProviderPicker
                    id={`${id}-kind`}
                    reset={{
                        title: "Reset new provider",
                        onClick: onReset,
                        disabled: pristine || loading || connecting,
                        status: pristine ? "Unset" : undefined,
                    }}
                    selectFirstOnTabChange
                    value={kind}
                    options={choices.map(({ value, title }) => ({
                        value, kind: value, title: title.replace(" (CLI)", ""),
                    }))}
                    onChange={(value) => {
                        setKind(value as HarnessProviderKind);
                        setConnecting(false);
                        setSignedIn(false);
                        setBaseUrl("");
                        setApiKey("");
                        setChosenParameters(null);
                        setCliAccount(undefined);
                        setError(undefined);
                    }}
                />
            )}
            {!provider && !cli_available && (
                <P noMargin className="text-sm text-ink-secondary">
                    CLI providers (Claude Code, Codex and the rest) need the CLI companion, which isn't running on this install. Run the installer again to set it up (add <Span className="font-mono">--cli-providers</Span> if it was turned off).
                </P>
            )}
            <Input
                id={`${id}-name`}
                title="Name"
                label="Name"
                showLabel
                placeholder={isCliProvider(kind) ? `${preset.title.replace(" (CLI)", "")} (work)` : preset.title}
                defaultValue={name}
                {...(isCliProvider(kind)
                    ? { info: "Name each account so you can tell them apart in the model picker. Left empty, a second one is numbered." }
                    : {})}
                onChange={(e) => setName(e.target.value)}
            />
            {isCliProvider(kind) ? (
                <CliConnection key={kind} kind={kind} editing={!!provider} provider_id={provider?.id}
                    onConnected={provider ? undefined : async (account) => {
                        setCliAccount(account);
                        await save(account);
                    }}
                    onPending={setConnecting} onSignedIn={setSignedIn} />
            ) : <>
                <Input
                    id={`${id}-base-url`}
                    key={`${id}-base-url-${kind}`}
                    title="API address"
                    label="API address"
                    showLabel
                    placeholder={preset.base_url || "http://localhost:8000/v1"}
                    defaultValue={base_url}
                    info={
                        preset.base_url
                            ? `Leave empty for ${preset.base_url}`
                            : "Required: the server's OpenAI-compatible base URL."
                    }
                    onChange={(e) => setBaseUrl(e.target.value)}
                />
                <Input
                    key={kind}
                    id={`${id}-key`}
                    title="API key"
                    label="API key"
                    showLabel
                    type="password"
                    autoComplete="off"
                    placeholder={
                        provider?.has_key
                            ? "Saved. Type a new key to replace it."
                            : "Paste the key"
                    }
                    info={
                        preset.key_env
                            ? `Encrypted before it's stored. If empty, ${preset.key_env} from the environment is used.`
                            : "Encrypted before it's stored. Optional for this provider."
                    }
                    onChange={(e) => setApiKey(e.target.value)}
                />
                {provider?.has_key ? (
                    <Checkbox
                        title="Remove the saved key"
                        label="Remove the saved key"
                        checked={clear_key}
                        changeHandler={setClearKey}
                    />
                ) : null}
                <Input
                    id={`${id}-context`}
                    title="Context window"
                    label="Context window"
                    showLabel
                    type="number"
                    min={0}
                    max={AppData.HarnessProviderContextMax}
                    step={1}
                    numberText
                    rawNumber
                    defaultValue={context_length}
                    suffix="tokens"
                    info={`The window every model this provider lists without one of its own is given. Leave empty if its list carries them (OpenRouter's does). A run sizes itself to the model's window less the room its answer needs, so with nothing declared it assumes ${AppData.HarnessUnknownContextWindow.toLocaleString("en-US")} tokens, and a smaller model refuses such a prompt and stops the run with its own limit.`}
                    onChange={(e) => setContextLength(e.target.value)}
                    placeholder="Eg. 1,000,000"
                />
                <HarnessProviderParameters
                    parameters={parameters}
                    onChange={setChosenParameters}
                />
            </>}
            <Checkbox
                title="Turn this provider on"
                label="Turned on"
                checked={enabled}
                changeHandler={setEnabled}
            />
            <Stack className="gap-3! items-stretch">
                <SettingsStatus
                    status={error ? { error: true, msg: error } : undefined}
                />
                <Row className="gap-2! flex-nowrap justify-end">
                    <Button
                        title="Cancel"
                        type="button"
                        variant="ghost"
                        color="gray"
                        size="small"
                        disabled={loading}
                        onClick={onCancel}
                    >
                        Cancel
                    </Button>
                    <Button
                        title={provider ? "Save provider" : "Add provider"}
                        type="submit"
                        size="small"
                        loading={loading}
                        disabled={loading || connecting || needsSignIn}
                    >
                        {provider ? "Save provider" : "Add provider"}
                    </Button>
                </Row>
            </Stack>
        </Form>
    );
}
