import { useState } from "react";
import AddFormActions from "@/src/layouts/bots/(partials)/add-form-actions";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import Checkbox from "@moduletrace/twui/form/Checkbox";
import Form from "@moduletrace/twui/form/Form";
import SearchSelect from "@moduletrace/twui/form/SearchSelect";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { ExtensionTargets } from "@/src/types";
import SettingsStatus from "../../(partials)/settings-status";
import Spacer from "@moduletrace/twui/layout/Spacer";

type Props = {
    /**
     * What is being given: an app, or a router of apps. Each has its own
     * routes, with the same three tiers.
     */
    subject: { kind: "connector" | "router"; id: number; name: string; all_bots: boolean };
    access: { bot_ids: number[]; workspace_ids: number[] } | undefined;
    targets: ExtensionTargets;
    /**
     * The bots the viewer reaches, for their own runs there.
     */
    bots: { id: number; name: string }[];
    onSaved: (msg: string) => void;
    onCancel: () => void;
};

/**
 * Where one connector app or router reaches. A bot picked here is personal:
 * only the runs of whoever picked it see it there. Workspaces and every bot
 * are the install's, so a super admin sets those.
 */
export default function ConnectorAccessModal({
    subject,
    access,
    targets,
    bots,
    onSaved,
    onCancel,
}: Props) {
    const [all_bots, setAllBots] = useState(Boolean(subject.all_bots));
    const router = subject.kind == "router";
    const id_body = router ? { router_id: subject.id } : { connector_id: subject.id };
    const [bot_ids, setBotIds] = useState<number[]>(access?.bot_ids || []);
    const [workspace_ids, setWorkspaceIds] = useState<number[]>(
        access?.workspace_ids || [],
    );
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>();

    const submit = async () => {
        if (loading) return;

        setLoading(true);
        setError(undefined);

        if (targets.can_edit) {
            const saved = await postAdminApi({
                path: router ? "connectors/set-router-access" : "connectors/set-access",
                body: { ...id_body, workspace_ids, all_bots },
            });

            if (!saved.success) {
                setLoading(false);
                setError(saved.msg || "Couldn't save where it reaches.");
                return;
            }
        }

        const before = new Set(access?.bot_ids || []);
        const after = new Set(bot_ids);
        const changes = [
            ...[...after]
                .filter((bot_id) => !before.has(bot_id))
                .map((bot_id) => ({ bot_id, attached: true })),
            ...[...before]
                .filter((bot_id) => !after.has(bot_id))
                .map((bot_id) => ({ bot_id, attached: false })),
        ];

        for (const change of changes) {
            const res = await postAdminApi({
                path: router ? "connectors/set-bot-router" : "connectors/set-bot",
                body: {
                    ...id_body,
                    bot_id: change.bot_id,
                    attached: change.attached,
                },
            });

            if (!res.success) {
                setLoading(false);
                setError(res.msg || "Couldn't change one of your bots.");
                return;
            }
        }

        setLoading(false);

        onSaved(`Saved where ${subject.name} reaches.`);
    };

    const ids = (value: unknown) =>
        (Array.isArray(value) ? value : value ? [value] : []).map(Number);

    return (
        <AddModalShell
            open
            setOpen={(next) => !next && onCancel()}
            title={`Who gets ${subject.name}`}
            description={
                router
                    ? "A bot picked here is yours: it reaches the router's apps only in your runs there, with your own accounts. A workspace reaches everyone working in it, with every account connected for those apps. Every bot reaches the whole install, each user with their own accounts."
                    : "A bot picked here is yours: it reaches the connector only in your runs there, with your own accounts. A workspace reaches everyone working in it, with every account connected for this connector. Every bot reaches the whole install, each user with their own accounts."
            }
        >
            <Form
                className="w-full gap-4! items-stretch pt-4"
                onSubmit={submit}
            >
                <SearchSelect
                    id={`${subject.kind}-${subject.id}-my-bots`}
                    title="Your bots"
                    label="Your bots"
                    showLabel
                    multiple
                    placeholder="Pick the bots that get it, for you"
                    options={bots.map((bot) => ({
                        value: String(bot.id),
                        title: bot.name,
                    }))}
                    defaultValues={bot_ids.map(String)}
                    info="Only your own runs on these bots see it, nobody else's."
                    changeHandler={(value) => setBotIds(ids(value))}
                />
                {targets.can_edit ? (
                    <>
                        <Checkbox
                            title="Every bot"
                            label="Every bot, for every user: everyone's runs reach it, with their own accounts."
                            checked={all_bots}
                            changeHandler={setAllBots}
                        />
                        <Spacer className="h-4" />
                        <SearchSelect
                            id={`${subject.kind}-${subject.id}-workspaces`}
                            title="Workspaces"
                            label="Workspaces"
                            showLabel
                            multiple
                            placeholder="Pick the workspaces that get it"
                            options={targets.workspaces.map((workspace) => ({
                                value: String(workspace.id),
                                title: workspace.name,
                            }))}
                            defaultValues={workspace_ids.map(String)}
                            info="Everyone working in these reaches it, with their own accounts."
                            changeHandler={(value) =>
                                setWorkspaceIds(ids(value))
                            }
                        />
                    </>
                ) : null}
                <AddFormActions
                    submit_label="Save"
                    loading={loading}
                    onCancel={onCancel}
                />
                <SettingsStatus
                    status={error ? { error: true, msg: error } : undefined}
                />
            </Form>
        </AddModalShell>
    );
}
