import checkS3Write from "./check-s3-write";
import grabS3BucketState from "./grab-s3-bucket-state";
import listS3Objects from "./list-s3-objects";
import s3ErrorMessage from "./s3-error-message";
import type { S3Config } from "./s3-types";

export type S3SetupStep = {
    label: string;
    status: "ok" | "fail" | "skipped";
    detail?: string;
};

type Params = {
    config: S3Config;
    bucket: string;
};

/**
 * Tries a setup one step at a time and says what each found, so a form can
 * show which permission is missing: whether the service answers and takes
 * the key, whether the bucket can be read, and whether it can be written.
 * Creates nothing: a bucket that isn't there yet is reported as one that
 * will be made on save, and the steps after it are skipped.
 */
export default async function testS3Setup({ config, bucket }: Params): Promise<{ ok: boolean; steps: S3SetupStep[] }> {
    const steps: S3SetupStep[] = [];
    const done = () => ({ ok: steps.every((step) => step.status != "fail"), steps });
    const skip = (labels: string[], detail: string) =>
        labels.forEach((label) => steps.push({ label, status: "skipped", detail }));

    const state = await grabS3BucketState({ config, bucket });

    if (state == "unreachable") {
        steps.push({
            label: "Reach the service",
            status: "fail",
            detail: "It didn't answer. Check the endpoint address (and the region) and that this machine can reach it.",
        });
        skip(["Read the bucket", "Write to the bucket"], "Needs the service first.");

        return done();
    }

    if (state == "wrong_region") {
        steps.push({
            label: "Reach the service",
            status: "fail",
            detail: `${bucket} exists in another region than the one set.`,
        });
        skip(["Read the bucket", "Write to the bucket"], "Needs the right region first.");

        return done();
    }

    if (state == "denied") {
        steps.push({
            label: "Reach the service",
            status: "fail",
            detail: `The service answered but refused the key for ${bucket}: the key id or secret is wrong, or the token isn't allowed on this bucket.`,
        });
        skip(["Read the bucket", "Write to the bucket"], "Needs the key accepted first.");

        return done();
    }

    steps.push({ label: "Reach the service", status: "ok", detail: "It answered and took the key." });

    if (state == "missing") {
        steps.push({
            label: `Bucket ${bucket}`,
            status: "ok",
            detail: "It doesn't exist yet. Saving creates it, which needs a token that may create buckets (on Cloudflare R2, Admin Read & Write).",
        });
        skip(["Read the bucket", "Write to the bucket"], "Checked once the bucket exists.");

        return done();
    }

    steps.push({ label: `Bucket ${bucket}`, status: "ok", detail: "It exists." });

    try {
        await listS3Objects({ config, bucket, limit: 1 });
        steps.push({ label: "Read the bucket", status: "ok" });
    } catch (error: unknown) {
        steps.push({ label: "Read the bucket", status: "fail", detail: s3ErrorMessage({ error }) });
    }

    const write_problem = await checkS3Write({ config, bucket });

    steps.push(
        write_problem
            ? { label: "Write to the bucket", status: "fail", detail: write_problem }
            : { label: "Write to the bucket", status: "ok" },
    );

    return done();
}
