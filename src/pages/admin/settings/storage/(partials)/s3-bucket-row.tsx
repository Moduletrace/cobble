import { useState } from "react";
import { Cloud, Pencil, ShieldCheck, Star, Trash2, Users } from "lucide-react";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import Tag from "@moduletrace/twui/elements/Tag";
import IconTile from "@/src/components/general/icon-tile";
import { S3Providers } from "@/src/dict/s3-dict";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { PublicS3Bucket, WorkspaceWithActivity } from "@/src/types";
import SettingsListRow from "../../(partials)/settings-list-row";
import SettingsRowMenu from "../../(partials)/settings-row-menu";
import SettingsRowMenuItem from "../../(partials)/settings-row-menu-item";
import SettingsRowMenuPanel from "../../(partials)/settings-row-menu-panel";
import S3BucketAccessModal from "./s3-bucket-access-modal";
import S3BucketMoveNote from "./s3-bucket-move-note";

type Props = {
    bucket: PublicS3Bucket;
    bots: { id: number; name: string }[];
    workspaces: WorkspaceWithActivity[];
    onEdit: () => void;
    onChanged: (msg: string) => void;
    onError: (msg: string) => void;
};

/**
 * One bucket: where it is, whether it is the primary, how a rename stands
 * and which bots and workspaces reach it. The coordinator reaches every
 * bucket.
 */
export default function S3BucketRow({ bucket, bots, workspaces, onEdit, onChanged, onError }: Props) {
    const [busy, setBusy] = useState<string>();
    const [access_open, setAccessOpen] = useState(false);

    const post = async ({ path, body, key, done }: { path: string; body?: Record<string, unknown>; key: string; done?: string }) => {
        setBusy(key);

        const res = await postAdminApi({ path: `s3-buckets/${path}`, body: { s3_bucket_id: bucket.id, ...body } });

        setBusy(undefined);

        if (!res.success) {
            onError(res.msg || "That didn't work.");
            return;
        }

        onChanged(res.msg || done || "Saved.");
    };

    const moving = bucket.move_status == "copying";
    const service = S3Providers.find((it) => it.value == bucket.provider)?.title || bucket.provider;

    const remove = () => {
        if (
            !window.confirm(
                `Remove ${bucket.title} from Cobble? The bucket ${bucket.bucket} and everything in it stay at the service; Cobble only forgets the key and the access given.`,
            )
        ) {
            return;
        }

        post({ path: "delete-s3-bucket", key: "delete" });
    };

    return (
        <Stack className="w-full gap-0! items-stretch border-b border-solid border-hairline py-1 last:border-b-0">
            <SettingsListRow
                avatar={<IconTile Icon={Cloud} />}
                title={bucket.title}
                badge={bucket.is_primary ? "Primary" : !bucket.enabled ? "Off" : undefined}
                subtitle={`${bucket.bucket} - ${service}${bucket.region ? `, ${bucket.region}` : ""}`}
            >
                <SettingsRowMenu title={`${bucket.title} menu`} disabled={Boolean(busy) || moving}>
                    <SettingsRowMenuPanel>
                        <SettingsRowMenuItem icon={Pencil} title="Edit" onClick={onEdit} />
                        {!bucket.is_primary && bucket.enabled ? (
                            <SettingsRowMenuItem
                                icon={Star}
                                title="Make primary"
                                description="Backups go here, and bots use it when they name no bucket."
                                onClick={() => post({ path: "set-primary-s3-bucket", key: "primary", done: "It is the primary bucket now." })}
                            />
                        ) : null}
                        <SettingsRowMenuItem icon={Users} title="Who gets it" onClick={() => setAccessOpen(true)} />
                        <SettingsRowMenuItem
                            icon={ShieldCheck}
                            title="Check connection"
                            onClick={() => post({ path: "test-s3-bucket", key: "test" })}
                        />
                        <SettingsRowMenuItem
                            icon={Trash2}
                            title="Remove"
                            description="Cobble forgets it. The bucket and its content stay at the service."
                            onClick={remove}
                        />
                    </SettingsRowMenuPanel>
                </SettingsRowMenu>
            </SettingsListRow>
            <Stack className="w-full gap-2! items-stretch px-3 pt-1 pb-3">
                <S3BucketMoveNote
                    bucket={bucket}
                    busy={Boolean(busy)}
                    onRetry={() => post({ path: "retry-s3-bucket-move", key: "retry", done: "Copying again." })}
                    onCancel={() => post({ path: "cancel-s3-bucket-move", key: "cancel", done: "Keeping the old name." })}
                />
                {bucket.is_primary && bucket.backups_enabled ? (
                    <Tag color="gray">Backups are sent here{bucket.backups_keep ? `, ${bucket.backups_keep} of each kind kept` : ""}</Tag>
                ) : null}
                <Span className="text-[12px] leading-4 text-ink-secondary">
                    {bucket.bots.length || bucket.workspaces.length
                        ? `Given to ${[
                              ...bucket.bots.map((bot) => bot.name),
                              ...bucket.workspaces.map((workspace) => `${workspace.name} (every bot there)`),
                          ].join(", ")}.`
                        : "No bot or workspace has it yet, so only the coordinator can use it. Use Who gets it in the menu."}
                </Span>
                {access_open ? (
                    <S3BucketAccessModal
                        bucket={bucket}
                        bots={bots}
                        workspaces={workspaces}
                        onSaved={(msg) => {
                            setAccessOpen(false);
                            onChanged(msg);
                        }}
                        onCancel={() => setAccessOpen(false)}
                    />
                ) : null}
            </Stack>
        </Stack>
    );
}
