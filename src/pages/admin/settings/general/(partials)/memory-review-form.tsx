import { useState } from "react";
import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import Checkbox from "@moduletrace/twui/form/Checkbox";
import Form from "@moduletrace/twui/form/Form";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import type { MemoryReviewSettingOverview } from "@/src/types";
import SettingsSaveBar from "../../(partials)/settings-save-bar";

type Props = {
    setting?: MemoryReviewSettingOverview | null;
};

/**
 * The memory review's on/off switch, saved on its own without a reload.
 */
export default function MemoryReviewForm({ setting }: Props) {
    const [saved, setSaved] = useState(setting?.enabled ?? true);
    const [enabled, setEnabled] = useState(saved);
    /**
     * The checkbox only reads `defaultChecked` when it mounts, so
     * discarding remounts it with the saved value.
     */
    const [form_key, setFormKey] = useState(0);
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{
        msg?: string;
        error?: boolean;
        success?: boolean;
    }>();

    const save = async () => {
        setLoading(true);
        setStatus(undefined);

        const res = await fetchApi<{}, APIResponseObject<MemoryReviewSettingOverview>>(
            "/api/admin/settings/memory-review",
            { method: "POST", body: { enabled } },
        ).catch(() => null);

        setLoading(false);

        if (!res?.success || !res.singleRes) {
            setStatus({ error: true, msg: res?.msg || `Couldn't save it.` });
            return;
        }

        setSaved(res.singleRes.enabled);
        setEnabled(res.singleRes.enabled);
        setStatus({
            success: true,
            msg: res.singleRes.enabled
                ? "Saved: bots remember from quiet conversations."
                : "Saved: bots only remember while they chat.",
        });
    };

    const discard = () => {
        setEnabled(saved);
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
            <Stack id="enabled" className="w-full gap-2! items-stretch scroll-mt-24">
                <Checkbox
                    key={`enabled-${form_key}`}
                    title="Remember from quiet conversations"
                    label="Remember from quiet conversations"
                    defaultChecked={enabled}
                    clickDispatchHandler={(checked) => {
                        setEnabled(Boolean(checked));
                        setStatus(undefined);
                    }}
                />
                <Span className="text-[13px] leading-[18px] text-ink-secondary">
                    Costs one model call per quiet conversation. When it's off, bots still save what you ask them to
                    remember while you chat.
                </Span>
            </Stack>
            <SettingsSaveBar
                dirty={enabled != saved}
                loading={loading}
                status={status}
                save_label="Save"
                onDiscard={discard}
            />
        </Form>
    );
}
