import { useState } from "react";
import Checkbox from "@moduletrace/twui/form/Checkbox";
import Form from "@moduletrace/twui/form/Form";
import SearchSelect from "@moduletrace/twui/form/SearchSelect";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import AddFormActions from "@/src/layouts/bots/(partials)/add-form-actions";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import type { BotWithLastMessage } from "@/src/types";

type Props = {
    workspace_id: number;
    workspace_name: string;
    user_id: number;
    person_name: string;
    /**
     * The workspace's workers, to pick from.
     */
    bots: BotWithLastMessage[];
    limited: boolean;
    bot_ids: number[];
    onClose: () => void;
    onSaved: (saved: { limited: boolean; bot_ids: number[] }) => void;
};

/**
 * Which bots a member chats with in one workspace
 * (`api/admin/workspaces/set-user-bots`, crew managers): every worker
 * there, or only the ones picked. It asks first.
 */
export default function WorkspacePersonBotsModal({
    workspace_id,
    workspace_name,
    user_id,
    person_name,
    bots,
    limited: initial_limited,
    bot_ids: initial_bot_ids,
    onClose,
    onSaved,
}: Props) {
    const [limited, setLimited] = useState(initial_limited);
    const [bot_ids, setBotIds] = useState(initial_bot_ids);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>();

    const submit = async () => {
        if (loading) return;

        const question = limited
            ? `Let ${person_name} chat only with ${bot_ids.length ? `the ${bot_ids.length} bot${bot_ids.length == 1 ? "" : "s"} picked` : "no bot"} in ${workspace_name}?`
            : `Let ${person_name} chat with every bot in ${workspace_name}?`;

        if (!window.confirm(question)) return;

        setLoading(true);
        setError(undefined);

        const res = await postAdminApi<{ limited: boolean; bot_ids: number[] }>({
            path: "workspaces/set-user-bots",
            body: { workspace_id, user_id, limited, bot_ids },
        });

        setLoading(false);

        if (!res.success || !res.singleRes) {
            setError(res.msg || "Couldn't save.");
            return;
        }

        onSaved(res.singleRes);
        onClose();
    };

    const ids = (value: unknown) => (Array.isArray(value) ? value : value ? [value] : []).map(Number);

    return (
        <AddModalShell
            open
            setOpen={(open) => !open && onClose()}
            title={`${person_name}'s bots in ${workspace_name}`}
            description="By default a member chats with every bot in the workspace. Limit them to the ones picked here; the others don't show for them in this workspace, and their tasks here stay hidden from them."
        >
            <Form className="w-full gap-4! items-stretch pt-4" onSubmit={submit}>
                <Checkbox
                    title="Only the bots picked here"
                    label="Only the bots picked here"
                    checked={limited}
                    changeHandler={setLimited}
                />
                {limited ? (
                    <SearchSelect
                        id={`workspace-user-bots-${workspace_id}-${user_id}`}
                        title="Bots"
                        label="Bots"
                        showLabel
                        multiple
                        placeholder="Pick the bots they chat with here"
                        options={bots.map((bot) => ({
                            value: String(bot.id),
                            title: bot.role ? `${bot.name} (${bot.role})` : String(bot.name),
                        }))}
                        defaultValues={bot_ids.map(String)}
                        info={`A bot added to ${workspace_name} later isn't theirs until it's picked here.`}
                        changeHandler={(value) => setBotIds(ids(value))}
                    />
                ) : null}
                <AddFormActions submit_label="Save" loading={loading} error={error} onCancel={onClose} />
            </Form>
        </AddModalShell>
    );
}
