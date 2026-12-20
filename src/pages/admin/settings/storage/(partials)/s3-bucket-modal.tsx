import { useEffect, useState } from "react";
import Checkbox from "@moduletrace/twui/form/Checkbox";
import Form from "@moduletrace/twui/form/Form";
import Input from "@moduletrace/twui/form/Input";
import Select from "@moduletrace/twui/form/Select";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { S3Providers, type S3Provider } from "@/src/dict/s3-dict";
import AddFormActions from "@/src/layouts/bots/(partials)/add-form-actions";
import AddModalShell from "@/src/layouts/bots/(partials)/add-modal-shell";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { S3SetupStep } from "@/src/functions/backend/s3/test-s3-setup";
import type { PublicS3Bucket } from "@/src/types";
import S3SetupSteps from "./s3-setup-steps";
import Spacer from "@moduletrace/twui/layout/Spacer";

type Props = {
    /**
     * Edits this one; adds one when not given.
     */
    bucket?: PublicS3Bucket;
    /**
     * The install's name as a bucket name, for a new bucket.
     */
    default_name: string;
    onSaved: (msg: string) => void;
    onCancel: () => void;
};

/**
 * Adds or edits a bucket. A new one is named after the install; on an
 * existing one the name can be changed, which copies everything into a
 * bucket of the new name and deletes the old one once the copy is checked.
 */
export default function S3BucketModal({
    bucket,
    default_name,
    onSaved,
    onCancel,
}: Props) {
    const [title, setTitle] = useState(bucket?.title || "");
    const [provider, setProvider] = useState<S3Provider>(
        bucket?.provider || "aws",
    );
    const [endpoint, setEndpoint] = useState(bucket?.endpoint || "");
    const [region, setRegion] = useState(bucket?.region || "");
    const [name, setName] = useState(bucket?.bucket || default_name);
    const [access_key_id, setAccessKeyId] = useState(
        bucket?.access_key_id || "",
    );
    const [secret_access_key, setSecretAccessKey] = useState("");
    const [enabled, setEnabled] = useState(bucket ? bucket.enabled : true);
    const [backups_enabled, setBackupsEnabled] = useState(
        bucket ? bucket.backups_enabled : true,
    );
    const [backups_keep, setBackupsKeep] = useState(
        String(bucket?.backups_keep ?? 10),
    );
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string>();
    const [testing, setTesting] = useState(false);
    const [steps, setSteps] = useState<S3SetupStep[]>();

    const id = `s3-bucket-${bucket?.id || "new"}`;
    const hints = S3Providers.find((it) => it.value == provider)!;
    const renaming = Boolean(
        bucket && name.trim().toLowerCase() != bucket.bucket,
    );
    const connection_changed = Boolean(
        bucket &&
        (provider != bucket.provider ||
            endpoint.trim() != bucket.endpoint ||
            (region.trim() || hints.region_hint) !=
                (bucket.region || hints.region_hint) ||
            access_key_id.trim() != bucket.access_key_id ||
            secret_access_key.trim()),
    );

    /**
     * A result is about the values it was run on: editing one makes it stale.
     */
    useEffect(
        () => setSteps(undefined),
        [provider, endpoint, region, name, access_key_id, secret_access_key],
    );

    /**
     * Tries the values as typed, saved or not, so a missing permission is
     * found here and not at the first backup.
     */
    const test = async () => {
        if (testing || loading) return;

        setTesting(true);
        setError(undefined);
        setSteps(undefined);

        const res = await postAdminApi<{ steps: S3SetupStep[] }>({
            path: "s3-buckets/test-s3-setup",
            body: {
                s3_bucket_id: bucket?.id,
                provider,
                endpoint,
                region,
                bucket: name,
                access_key_id,
                secret_access_key,
            },
        });

        setTesting(false);

        if (!res.success || !res.singleRes) {
            setError(res.msg || "Couldn't run the test.");
            return;
        }

        setSteps(res.singleRes.steps);
    };

    const submit = async () => {
        if (loading) return;

        if (
            renaming &&
            !window.confirm(
                `Rename ${bucket!.bucket} to ${name.trim().toLowerCase()}?\n\nEverything in it is copied to the new bucket and checked, and only then is the old bucket deleted. Backups and bots can't use it meanwhile.`,
            )
        ) {
            return;
        }

        setLoading(true);
        setError(undefined);

        const res = await postAdminApi({
            path: "s3-buckets/save-s3-bucket",
            body: {
                s3_bucket_id: bucket?.id,
                title,
                provider,
                endpoint,
                region,
                bucket: name,
                access_key_id,
                secret_access_key,
                enabled,
                backups_enabled,
                backups_keep: Number(backups_keep) || 0,
            },
        });

        setLoading(false);

        if (!res.success) {
            setError(res.msg || "Couldn't save it.");
            return;
        }

        onSaved(res.msg || "Saved.");
    };

    return (
        <AddModalShell
            open
            setOpen={(next) => !next && onCancel()}
            title={bucket ? `Edit ${bucket.title}` : "Add a bucket"}
            description="Amazon S3, Cloudflare R2 or any S3-compatible service. Cobble reaches the service when you save, and creates the bucket if it isn't there."
        >
            <Form
                className="w-full gap-4! items-stretch pt-4"
                onSubmit={submit}
            >
                <Select
                    id={`${id}-provider`}
                    title="Service"
                    label="Service"
                    showLabel
                    options={S3Providers.map((it) => ({
                        value: it.value,
                        title: it.title,
                        default: it.value == provider,
                    }))}
                    changeHandler={(value) =>
                        setProvider(String(value) as S3Provider)
                    }
                />
                <Input
                    id={`${id}-title`}
                    title="Name in this list"
                    label="Name in this list"
                    showLabel
                    placeholder="Backups on R2"
                    defaultValue={title}
                    autoComplete="off"
                    onChange={(e) => setTitle(e.target.value)}
                />
                <Input
                    id={`${id}-endpoint`}
                    title="Endpoint"
                    label="Endpoint"
                    showLabel
                    placeholder={hints.endpoint_hint}
                    defaultValue={endpoint}
                    autoComplete="off"
                    info={
                        provider == "aws"
                            ? "Leave empty to use Amazon's address for the region."
                            : provider == "r2"
                              ? "Your account's address, from the R2 overview page. Don't add the bucket name."
                              : "The service's address."
                    }
                    onChange={(e) => setEndpoint(e.target.value)}
                />
                <Row className="w-full gap-4! flex-nowrap items-start">
                    <Input
                        id={`${id}-region`}
                        title="Region"
                        label="Region"
                        showLabel
                        placeholder={hints.region_hint}
                        defaultValue={region}
                        autoComplete="off"
                        wrapperWrapperProps={{
                            className: "w-[160px] shrink-0",
                        }}
                        onChange={(e) => setRegion(e.target.value)}
                    />
                    <Input
                        id={`${id}-bucket`}
                        title="Bucket name"
                        label="Bucket name"
                        showLabel
                        placeholder={default_name}
                        defaultValue={name}
                        autoComplete="off"
                        info="Made from the app name in Settings > General. Lowercase letters, digits and hyphens."
                        wrapperWrapperProps={{ className: "grow min-w-0" }}
                        onChange={(e) => setName(e.target.value)}
                    />
                </Row>
                <Input
                    id={`${id}-key`}
                    title="Access key id"
                    label="Access key id"
                    showLabel
                    defaultValue={access_key_id}
                    autoComplete="off"
                    onChange={(e) => setAccessKeyId(e.target.value)}
                />
                <Input
                    id={`${id}-secret`}
                    title="Secret access key"
                    label="Secret access key"
                    showLabel
                    type="password"
                    placeholder={
                        bucket ? "Saved. Type a new one to replace it." : ""
                    }
                    autoComplete="new-password"
                    info="Stored encrypted and never shown again."
                    onChange={(e) => setSecretAccessKey(e.target.value)}
                />
                <Checkbox
                    title="On"
                    label="On: backups and bots may use it"
                    checked={enabled}
                    changeHandler={setEnabled}
                />
                <Checkbox
                    title="Backups"
                    label="Send backups here when this is the primary bucket"
                    checked={backups_enabled}
                    changeHandler={setBackupsEnabled}
                />

                <Spacer className="h-0" />

                <Input
                    id={`${id}-keep`}
                    title="Backups to keep"
                    label="Backups to keep"
                    showLabel
                    defaultValue={backups_keep}
                    inputMode="numeric"
                    info="How many of each kind (database and data) stay in the bucket. 0 keeps all of them."
                    onChange={(e) => setBackupsKeep(e.target.value)}
                    min={3}
                    max={30}
                    numberText
                />

                {renaming ? (
                    <Stack className="gap-1! items-stretch">
                        <Span className="text-[13px] leading-[18px] text-ink">
                            {connection_changed
                                ? "Renaming can't be saved together with a new key or service. Save one, then the other."
                                : `Saving copies everything in ${bucket!.bucket} to ${name.trim().toLowerCase()}, checks every object, and only then deletes ${bucket!.bucket}. Backups and bots can't use this bucket while it copies; if anything fails, nothing is deleted.`}
                        </Span>
                    </Stack>
                ) : null}
                {steps ? <S3SetupSteps steps={steps} /> : null}
                <AddFormActions
                    action={{
                        label: testing ? "Testing..." : "Test setup",
                        onClick: test,
                    }}
                    submit_label={
                        bucket
                            ? renaming
                                ? "Save and rename"
                                : "Save"
                            : "Add it"
                    }
                    loading={loading}
                    error={error}
                    onCancel={onCancel}
                />
            </Form>
        </AddModalShell>
    );
}
