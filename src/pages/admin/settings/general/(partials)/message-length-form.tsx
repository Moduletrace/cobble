import { useState } from "react";
import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import Form from "@moduletrace/twui/form/Form";
import Input from "@moduletrace/twui/form/Input";
import type { AttachmentSizeOverview, MessageLengthOverview } from "@/src/types";
import SettingsSaveBar from "../../(partials)/settings-save-bar";

type Props = {
    length?: MessageLengthOverview | null;
    attachment?: AttachmentSizeOverview | null;
};

/**
 * The longest chat message a user may send and the biggest file it (or a
 * task) may carry, saved together without a reload. Zero puts the code's
 * default back.
 */
export default function MessageLengthForm({ length, attachment }: Props) {
    const [overview, setOverview] = useState(length || undefined);
    const [attachment_overview, setAttachmentOverview] = useState(attachment || undefined);
    const [dirty, setDirty] = useState(false);
    const [max_chars, setMaxChars] = useState(String(length?.max_chars ?? ""));
    const [max_mb, setMaxMb] = useState(String(attachment?.max_mb ?? ""));
    /**
     * The input only reads `defaultValue` when it mounts, so discarding or
     * saving remounts it with the saved number.
     */
    const [form_key, setFormKey] = useState(0);
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{
        msg?: string;
        error?: boolean;
        success?: boolean;
    }>();

    const save = async () => {
        if (!window.confirm("Save how long a message users may send and how big an attachment may be? Open conversations pick it up when they reload.")) return;

        setLoading(true);
        setStatus(undefined);

        const res = await fetchApi<{}, APIResponseObject<MessageLengthOverview>>(
            "/api/admin/settings/message-length",
            {
                method: "POST",
                body: { max_chars: Number(max_chars) || 0 },
            },
        ).catch(() => null);

        const attachment_res = res?.success
            ? await fetchApi<{}, APIResponseObject<AttachmentSizeOverview>>(
                  "/api/admin/settings/attachment-size",
                  {
                      method: "POST",
                      body: { max_mb: Number(max_mb) || 0 },
                  },
              ).catch(() => null)
            : null;

        setLoading(false);

        if (!res?.success || !res.singleRes || (attachment_res && (!attachment_res.success || !attachment_res.singleRes))) {
            setStatus({
                error: true,
                msg:
                    attachment_res?.msg ||
                    res?.msg ||
                    `Couldn't save it.`,
            });
            return;
        }

        setOverview(res.singleRes);
        setMaxChars(String(res.singleRes.max_chars));
        if (attachment_res?.singleRes) {
            setAttachmentOverview(attachment_res.singleRes);
            setMaxMb(String(attachment_res.singleRes.max_mb));
        }
        setFormKey((key) => key + 1);
        setDirty(false);
        setStatus({
            success: true,
            msg: `Saved: messages can be up to ${res.singleRes.max_chars.toLocaleString("en")} characters, and attachments up to ${(attachment_res?.singleRes?.max_mb ?? Number(max_mb)) || "the default number of"} MB.`,
        });
    };

    const discard = () => {
        setMaxChars(String(overview?.max_chars ?? ""));
        setMaxMb(String(attachment_overview?.max_mb ?? ""));
        setFormKey((key) => key + 1);
        setDirty(false);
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
                key={`chars-${form_key}`}
                label="Longest message"
                id="max_chars"
                className="scroll-mt-24"
                type="number"
                min={0}
                max={overview?.max}
                step={1}
                numberText
                rawNumber
                defaultValue={max_chars}
                onChange={(event) => {
                    setMaxChars(event.target.value);
                    setDirty(true);
                    setStatus(undefined);
                }}
                suffix={`characters`}
                info={`Counts the message as written, formatting and mentions included. At most ${overview?.max?.toLocaleString("en") ?? ""}. 0 uses the default (${overview?.default_chars?.toLocaleString("en") ?? ""}).`}
            />
            <Input
                key={`mb-${form_key}`}
                label="Largest attachment"
                id="max_mb"
                className="scroll-mt-24"
                type="number"
                min={0}
                max={attachment_overview?.max}
                step={1}
                numberText
                rawNumber
                defaultValue={max_mb}
                onChange={(event) => {
                    setMaxMb(event.target.value);
                    setDirty(true);
                    setStatus(undefined);
                }}
                suffix={`MB`}
                info={`The biggest file one chat message (or task) may carry. At most ${attachment_overview?.max ?? ""} MB. 0 uses the default (${attachment_overview?.default_mb ?? ""} MB).`}
            />
            <SettingsSaveBar
                dirty={dirty}
                loading={loading}
                status={status}
                save_label="Save"
                onDiscard={discard}
            />
        </Form>
    );
}
