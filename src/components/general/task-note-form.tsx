import { useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import Textarea from "@moduletrace/twui/form/Textarea";
import { twMerge } from "tailwind-merge";
import { AppData } from "@/src/data/app-data";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import SettingsStatus from "@/src/pages/admin/settings/(partials)/settings-status";
import type { TaskDetail } from "@/src/types";

type Props = {
    task_id: number;
    onAdded: (params: { task: TaskDetail }) => void;
};

/**
 * Writes a note on an opened task: one box that grows with the text, with
 * its button inside (Ctrl or Cmd+Enter does the same). What was typed stays
 * when a save fails, and the reason shows under the box. The room left shows
 * only once it is running out.
 */
export default function TaskNoteForm({ task_id, onAdded }: Props) {
    const [text, setText] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string>();
    const length = text.trim().length;
    const too_long = length > AppData.TaskNoteMaxLength;
    const blocked = saving || !length || too_long;

    const submit = async () => {
        if (blocked) return;

        setSaving(true);
        setError(undefined);

        const res = await postAdminApi<TaskDetail>({
            path: "tasks/add-note",
            body: { task_id, text },
        }).catch(() => null);

        setSaving(false);

        if (!res?.success || !res.singleRes) {
            setError(res?.msg || "Couldn't add the note.");
            return;
        }

        setText("");
        onAdded({ task: res.singleRes });
    };

    return (
        <Stack className="w-full gap-2! items-stretch mt-4">
            <Stack
                className={twMerge(
                    "w-full gap-0! items-stretch rounded-default border border-solid border-hairline-strong bg-surface",
                    "transition-colors duration-[var(--m-fast)] focus-within:border-ink",
                )}
            >
                <Textarea
                    placeholder="Add a note: what happened, what you found, what's next"
                    aria-label="Add a note"
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    onKeyDown={(event) => {
                        if (
                            event.key != "Enter" ||
                            !(event.ctrlKey || event.metaKey)
                        )
                            return;

                        event.preventDefault();
                        submit().catch(() => {});
                    }}
                    rows={3}
                    readOnly={saving}
                    wrapperProps={{
                        className: "bg-transparent! outline-0! px-3 pt-3 pb-1",
                    }}
                    clearInputProps={{ className: "hidden" }}
                    className="field-sizing-content min-h-16 max-h-60 resize-none text-[13px] leading-5 text-ink"
                />
                <Row className="w-full gap-3! flex-nowrap items-center px-2 pb-2 pl-3">
                    <Span className="min-w-0 truncate text-[11px] leading-4 text-ink-secondary">
                        {length > AppData.TaskNoteMaxLength * 0.8
                            ? `${length.toLocaleString()} of ${AppData.TaskNoteMaxLength.toLocaleString()} characters`
                            : "Markdown works. Ctrl or Cmd+Enter adds it."}
                    </Span>
                    <Button
                        title="Add the note"
                        type="button"
                        size="small"
                        loading={saving}
                        disabled={blocked}
                        onClick={() => submit().catch(() => {})}
                        className="ml-auto shrink-0"
                    >
                        Add note
                    </Button>
                </Row>
            </Stack>
            <SettingsStatus
                status={error ? { error: true, msg: error } : undefined}
            />
        </Stack>
    );
}
