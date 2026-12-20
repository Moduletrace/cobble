import { useContext, useState } from "react";
import { CloudDownload, Cloud, Trash2 } from "lucide-react";
import dayjs from "dayjs";
import Row from "@moduletrace/twui/layout/Row";
import IconTile from "@/src/components/general/icon-tile";
import RowIconButton from "@/src/components/general/row-icon-button";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { S3Backup } from "@/src/functions/backend/backups/s3/list-s3-backups";
import type { DataBackupRun } from "@/src/types";
import formatBytes from "@/src/utils/format-bytes";
import SettingsListRow from "../../(partials)/settings-list-row";
import { DataBackupRunContext } from "../(data)/data-backup-run-context";

type Props = {
    backup: S3Backup;
    onDeleted: () => void;
    onError: (msg: string) => void;
};

/**
 * One backup in the bucket: bring it back to this machine (where the usual
 * restore takes it from), or delete it from the bucket.
 */
export default function S3BackupRow({ backup, onDeleted, onError }: Props) {
    const { run, track } = useContext(DataBackupRunContext);
    const [loading, setLoading] = useState(false);

    const post = async ({ path, done }: { path: string; done: (res: { singleRes?: unknown }) => void }) => {
        setLoading(true);

        const res = await postAdminApi({ path: `backups/${path}`, body: { kind: backup.kind, name: backup.name } });

        setLoading(false);

        if (!res.success) {
            onError(res.msg || "That didn't work.");
            return;
        }

        done(res);
    };

    return (
        <SettingsListRow
            avatar={<IconTile Icon={Cloud} />}
            title={backup.name}
            badge={backup.kind == "db" ? "Database" : "Data"}
            subtitle={`${dayjs(backup.created_at).format("MMM D, YYYY HH:mm")} - ${formatBytes({ bytes: backup.size })}`}
        >
            <Row className="gap-1! flex-nowrap justify-end">
                <RowIconButton
                    icon={CloudDownload}
                    title="Bring it back to this machine, then restore it from the list above"
                    loading={loading}
                    disabled={Boolean(run)}
                    onClick={() => {
                        post({
                            path: "s3-fetch-backup",
                            done: (res) => track(res.singleRes as DataBackupRun),
                        });
                    }}
                />
                <RowIconButton
                    icon={Trash2}
                    title="Delete it from the bucket"
                    disabled={loading || Boolean(run)}
                    onClick={() => {
                        if (!window.confirm(`Delete ${backup.name} from the bucket? A copy on this machine stays.`)) return;

                        post({ path: "s3-delete-backup", done: onDeleted });
                    }}
                />
            </Row>
        </SettingsListRow>
    );
}
