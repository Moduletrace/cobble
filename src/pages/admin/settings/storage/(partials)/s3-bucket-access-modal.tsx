import { useState } from "react";
import Form from "@moduletrace/twui/form/Form";
import SearchSelect from "@moduletrace/twui/form/SearchSelect";
import AddFormActions from "@/src/layouts/bots/(partials)/add-form-actions";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { PublicS3Bucket, WorkspaceWithActivity } from "@/src/types";

type Props = {
    bucket: PublicS3Bucket;
    bots: { id: number; name: string }[];
    workspaces: WorkspaceWithActivity[];
    onSaved: (msg: string) => void;
    onCancel: () => void;
};

/**
 * Who gets a bucket: the bots and workspaces picked here, as for MCP
 * servers, tools and skills. A bot gets it everywhere it works; a workspace
 * gives it to every bot in it, there. The coordinator always has it.
 */
export default function S3BucketAccessModal({ bucket, bots, workspaces, onSaved, onCancel }: Props) {
    const [bot_ids, setBotIds] = useState(bucket.bots.map((bot) => bot.id));
    const [workspace_ids, setWorkspaceIds] = useState(bucket.workspaces.map((workspace) => workspace.id));
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>();

    const ids = (value: unknown) => (Array.isArray(value) ? value : value ? [value] : []).map(Number);

    const submit = async () => {
        if (loading || !window.confirm(`Save who gets ${bucket.title}?`)) return;

        setLoading(true);
        setError(undefined);

        const res = await postAdminApi({
            path: "s3-buckets/set-s3-bucket-targets",
            body: { s3_bucket_id: bucket.id, bot_ids, workspace_ids },
        });

        setLoading(false);

        if (!res.success) {
            setError(res.msg || "Couldn't save who gets it.");
            return;
        }

        onSaved(res.msg || "Saved.");
    };

    return (
        <AddModalShell
            open
            setOpen={(next) => !next && onCancel()}
            title={`Who gets ${bucket.title}`}
            description="A bot gets it everywhere it works; a workspace gives it to every bot in it, there. The coordinator always has every bucket."
        >
            <Form className="w-full gap-4! items-stretch pt-4" onSubmit={submit}>
                <SearchSelect
                    id={`s3-bucket-${bucket.id}-bots`}
                    title="Bots"
                    label="Bots"
                    showLabel
                    multiple
                    placeholder="Pick the bots that get it"
                    options={bots.map((bot) => ({ value: String(bot.id), title: bot.name }))}
                    defaultValues={bot_ids.map(String)}
                    info="They get it everywhere they work."
                    changeHandler={(value) => setBotIds(ids(value))}
                />
                <SearchSelect
                    id={`s3-bucket-${bucket.id}-workspaces`}
                    title="Workspaces"
                    label="Workspaces"
                    showLabel
                    multiple
                    placeholder="Pick the workspaces that get it"
                    options={workspaces.map((workspace) => ({
                        value: String(workspace.id),
                        title: workspace.name || `Workspace ${workspace.id}`,
                    }))}
                    defaultValues={workspace_ids.map(String)}
                    info="Every bot in these gets it, there."
                    changeHandler={(value) => setWorkspaceIds(ids(value))}
                />
                <AddFormActions submit_label="Save" loading={loading} error={error} onCancel={onCancel} />
            </Form>
        </AddModalShell>
    );
}
