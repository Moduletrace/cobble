import { useContext, useEffect, useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Stack from "@moduletrace/twui/layout/Stack";
import { Plus } from "lucide-react";
import { AppContext } from "@/src/pages/__root";
import type { PublicS3Bucket } from "@/src/types";
import SettingsGroup from "../../(partials)/settings-group";
import SettingsList from "../../(partials)/settings-list";
import SettingsStatus from "../../(partials)/settings-status";
import fetchS3Buckets from "../(functions)/fetch-s3-buckets";
import S3BucketModal from "../(partials)/s3-bucket-modal";
import S3BucketRow from "../(partials)/s3-bucket-row";

type Status = { error?: boolean; success?: boolean; msg?: string };

const PollMs = 2000;

/**
 * Every bucket. Super admins add them, make one the primary (backups go
 * there) and give bots and workspaces access, the way computers are given.
 * A rename copies in the background, so the list is read again while one
 * is copying.
 */
export default function S3BucketsSection() {
    const { pageProps } = useContext(AppContext);
    const [buckets, setBuckets] = useState<PublicS3Bucket[]>(pageProps?.s3_buckets || []);
    const [editing, setEditing] = useState<PublicS3Bucket | "new">();
    const [status, setStatus] = useState<Status>();

    const copying = buckets.some((bucket) => bucket.move_status == "copying");

    const reload = async (): Promise<boolean> => {
        const res = await fetchS3Buckets();

        if (!res.success || !res.payload) return false;

        setBuckets(res.payload);

        return true;
    };

    const refresh = async ({ msg }: { msg: string }) => {
        setEditing(undefined);

        if (!(await reload())) {
            setStatus({ error: true, msg: "That worked, but the list couldn't be read." });
            return;
        }

        setStatus({ success: true, msg });
    };

    useEffect(() => {
        if (!copying) return;

        const timer = setInterval(reload, PollMs);

        return () => clearInterval(timer);
    }, [copying]);

    return (
        <Stack className="w-full gap-4! items-stretch">
            <SettingsGroup
                title="S3 buckets"
                description="Amazon S3, Cloudflare R2 or any S3-compatible service. Backups go to the primary bucket, and a bot or workspace given a bucket can keep files in it with its s3 tools: a bot works in its own folder there (bots/<id>/) and never sees the backups. A new bucket is named after this install in Settings > General."
            >
                {editing ? (
                    <S3BucketModal
                        bucket={editing == "new" ? undefined : editing}
                        default_name={pageProps?.s3_default_bucket_name || "cobble"}
                        onSaved={(msg) => refresh({ msg })}
                        onCancel={() => setEditing(undefined)}
                    />
                ) : null}
                <SettingsList is_empty={!buckets.length} empty="No bucket yet.">
                    {buckets.map((bucket) => (
                        <S3BucketRow
                            key={bucket.id}
                            bucket={bucket}
                            bots={pageProps?.s3_bots || []}
                            workspaces={pageProps?.workspaces || []}
                            onEdit={() => setEditing(bucket)}
                            onChanged={(msg) => refresh({ msg })}
                            onError={(msg) => setStatus({ error: true, msg })}
                        />
                    ))}
                </SettingsList>
                {!editing ? (
                    <Button
                        title="Add a bucket"
                        type="button"
                        variant="ghost"
                        color="gray"
                        size="small"
                        onClick={() => setEditing("new")}
                        className="self-start gap-1!"
                    >
                        <Plus size={14} aria-hidden />
                        New bucket
                    </Button>
                ) : null}
                <SettingsStatus status={status} />
            </SettingsGroup>
        </Stack>
    );
}
