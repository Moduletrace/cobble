import { useContext, useEffect, useState } from "react";
import Tag from "@moduletrace/twui/elements/Tag";
import Span from "@moduletrace/twui/layout/Span";
import { AppContext } from "@/src/pages/__root";
import SettingsGroup from "../../(partials)/settings-group";
import SettingsList from "../../(partials)/settings-list";
import { DataBackupRunContext } from "../(data)/data-backup-run-context";
import fetchS3Backups, { type S3BackupsView } from "../(functions)/fetch-s3-backups";
import S3BackupRow from "../(partials)/s3-backup-row";
import S3UploadFailureNotice from "../(partials)/s3-upload-failure-notice";

/**
 * The backups in the primary S3 bucket (Settings > Storage), read when the
 * page opens, so the page's own props stay small. Shown only while a
 * primary bucket exists. A new backup is sent there by itself; the ones
 * here come back to this machine's lists to be restored.
 */
export default function S3BackupsSection() {
    const { pageProps } = useContext(AppContext);
    const { run, error, error_kind } = useContext(DataBackupRunContext);
    const [view, setView] = useState<S3BackupsView>();
    const [error_msg, setErrorMsg] = useState<string>();
    const [settled, setSettled] = useState(false);

    const bucket = pageProps?.s3_backup_bucket;
    const last = pageProps?.data_backup_run;

    useEffect(() => {
        if (!bucket) return;

        fetchS3Backups().then((res) => {
            if (res.success && res.singleRes) setView(res.singleRes);
            else setErrorMsg(res.msg || "Couldn't read the bucket.");
        });
    }, [bucket]);

    if (!bucket) return null;

    const reload = () => {
        setView(undefined);
        fetchS3Backups().then((res) => res.success && res.singleRes && setView(res.singleRes));
    };

    return (
        <SettingsGroup
            title="Backups in S3"
            description={`What is kept in ${bucket}. Every backup made here is sent to it, and the newest few are kept there. Bring one back to this machine to restore it from the lists above.`}
        >
            {last?.status == "done" && last.s3?.error && !settled ? (
                <S3UploadFailureNotice
                    error={last.s3.error}
                    onSettled={({ sent }) => {
                        setSettled(true);
                        if (sent) reload();
                    }}
                />
            ) : null}
            {run?.kind == "s3_fetch" ? <Tag color="gray">Bringing it back...</Tag> : null}
            {error && error_kind == "s3_fetch" ? <Tag color="error">{error}</Tag> : null}
            {error_msg ? <Tag color="error">{error_msg}</Tag> : null}
            {!view && !error_msg ? <Span size="small" variant="faded">Reading the bucket...</Span> : null}
            {view ? (
                <SettingsList is_empty={!view.backups.length} empty="No backups in the bucket yet.">
                    {view.backups.map((backup) => (
                        <S3BackupRow
                            key={`${backup.kind}-${backup.name}`}
                            backup={backup}
                            onDeleted={reload}
                            onError={setErrorMsg}
                        />
                    ))}
                </SettingsList>
            ) : null}
        </SettingsGroup>
    );
}
