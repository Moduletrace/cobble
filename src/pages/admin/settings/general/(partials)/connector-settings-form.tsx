import { useState } from "react";
import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import Form from "@moduletrace/twui/form/Form";
import Input from "@moduletrace/twui/form/Input";
import type { ConnectorSettingsOverview } from "@/src/types";
import SettingsSaveBar from "../../(partials)/settings-save-bar";

type Props = {
    settings?: ConnectorSettingsOverview | null;
};

/**
 * How many connector actions one run may take, saved on its own without a
 * reload. Zero puts the code's default back.
 */
export default function ConnectorSettingsForm({ settings }: Props) {
    const [overview, setOverview] = useState(settings || undefined);
    const [actions, setActions] = useState(String(settings?.actions_per_run ?? ""));
    /**
     * The input only reads its default when it mounts, so discarding or
     * saving remounts it with the saved value.
     */
    const [form_key, setFormKey] = useState(0);
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ msg?: string; error?: boolean; success?: boolean }>();
    const dirty = String(overview?.actions_per_run ?? "") != actions;

    const save = async () => {
        if (!window.confirm("Save how many connector actions one run may take? Runs that start from now on use it.")) return;

        setLoading(true);
        setStatus(undefined);

        const res = await fetchApi<{}, APIResponseObject<ConnectorSettingsOverview>>(
            "/api/admin/settings/connector-settings",
            { method: "POST", body: { actions_per_run: Number(actions) || 0 } },
        ).catch(() => null);

        setLoading(false);

        if (!res?.success || !res.singleRes) {
            setStatus({ error: true, msg: res?.msg || `Couldn't save it.` });
            return;
        }

        setOverview(res.singleRes);
        setActions(String(res.singleRes.actions_per_run));
        setFormKey((key) => key + 1);
        setStatus({ success: true, msg: `Saved: ${res.singleRes.actions_per_run} actions per run.` });
    };

    const discard = () => {
        setActions(String(overview?.actions_per_run ?? ""));
        setFormKey((key) => key + 1);
        setStatus(undefined);
    };

    return (
        <Form
            onSubmit={(event) => {
                event.preventDefault();
                save().catch(() => {});
            }}
            className="w-full gap-3! items-stretch"
        >
            <Input
                key={`actions-${form_key}`}
                label="Connector actions per run"
                id="actions_per_run"
                className="scroll-mt-24"
                type="number"
                min={0}
                max={overview?.max_actions_per_run}
                step={1}
                numberText
                rawNumber
                defaultValue={actions}
                onChange={(event) => {
                    setActions(event.target.value);
                    setStatus(undefined);
                }}
                suffix={`actions`}
                info={`Searching a router's tools and reading their arguments cost none. 0 uses the default (${overview?.default_actions_per_run ?? ""}).`}
            />
            <SettingsSaveBar dirty={dirty} loading={loading} status={status} save_label="Save" onDiscard={discard} />
        </Form>
    );
}
