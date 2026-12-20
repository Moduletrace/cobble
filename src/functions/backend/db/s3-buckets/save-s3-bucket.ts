import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_S3_BUCKETS, BunSQLiteTables } from "@/db/types/db";
import { S3ProviderValues, type S3Provider } from "@/src/dict/s3-dict";
import deleteS3Bucket from "@/src/functions/backend/s3/delete-s3-bucket";
import checkS3Write from "@/src/functions/backend/s3/check-s3-write";
import ensureS3Bucket from "@/src/functions/backend/s3/ensure-s3-bucket";
import grabS3BucketState from "@/src/functions/backend/s3/grab-s3-bucket-state";
import listS3Objects from "@/src/functions/backend/s3/list-s3-objects";
import s3Endpoint from "@/src/functions/backend/s3/s3-endpoint";
import type { S3Config } from "@/src/functions/backend/s3/s3-types";
import AppError from "@/src/utils/app-error";
import { encrypt } from "@/src/utils/crypt";
import s3BucketNameProblem from "@/src/utils/s3/s3-bucket-name-problem";
import assertS3Manager from "./assert-s3-manager";
import grabDefaultS3BucketName from "./grab-default-s3-bucket-name";
import grabS3BucketConfig from "./grab-s3-bucket-config";
import grabS3BucketRow from "./grab-s3-bucket-row";
import runS3BucketMove from "./run-s3-bucket-move";

type Params = {
    user_id: number | string;
    /**
     * Updates this bucket; adds one when not given.
     */
    s3_bucket_id?: number | string;
    title?: string;
    provider: S3Provider;
    endpoint?: string;
    region?: string;
    /**
     * Left out: the install's name as a slug on a new bucket, the saved
     * name on an existing one. A different name on an existing bucket
     * renames it (copy, check, delete the old).
     */
    bucket?: string;
    access_key_id: string;
    /**
     * Left out or empty keeps the saved one.
     */
    secret_access_key?: string;
    enabled?: boolean;
    backups_enabled?: boolean;
    backups_keep?: number;
};

export type SaveS3BucketResult = {
    s3_bucket_id: number;
    /**
     * A rename was started: the content is copying in the background.
     */
    moving: boolean;
    created_bucket: boolean;
};

/**
 * Adds or updates a bucket. The service is reached first: the bucket is used
 * as it is when it exists and created when it doesn't, so a wrong key or
 * endpoint fails here and not at the first backup. A new bucket is named
 * after the install; naming an existing one differently renames it, which
 * is a copy that is checked before the old bucket is deleted
 * (`runS3BucketMove`, in the background). A rename can't be saved together
 * with a change of key or service: the copy has to read the old bucket with
 * the settings it has.
 */
export default async function saveS3Bucket(params: Params): Promise<SaveS3BucketResult> {
    await assertS3Manager({ user_id: params.user_id });

    if (!S3ProviderValues.includes(params.provider)) throw new AppError("Pick the service.");

    const existing = params.s3_bucket_id ? await grabS3BucketRow({ s3_bucket_id: params.s3_bucket_id }) : null;

    if (existing?.move_status == "copying") {
        throw new AppError("This bucket is being copied to its new name. Wait for that to finish.");
    }

    const access_key_id = params.access_key_id.trim();
    const typed_secret = params.secret_access_key?.trim() || "";

    if (!access_key_id) throw new AppError("The access key id is needed.");
    if (!existing && !typed_secret) throw new AppError("The secret access key is needed.");

    const endpoint = (params.endpoint || "").trim();
    const region = (params.region || "").trim() || (params.provider == "r2" ? "auto" : "us-east-1");

    const secret_access_key = typed_secret || (existing ? (await grabS3BucketConfig({ row: existing })).secret_access_key : "");

    const config: S3Config = { provider: params.provider, endpoint, region, access_key_id, secret_access_key };

    s3Endpoint({ config });

    const bucket = (params.bucket?.trim() || existing?.bucket || (await grabDefaultS3BucketName())).toLowerCase();
    const problem = s3BucketNameProblem({ name: bucket });

    if (problem) throw new AppError(problem);

    const renaming = Boolean(existing && existing.bucket && bucket != existing.bucket);

    if (existing && renaming) {
        const connection_changed =
            existing.provider != config.provider ||
            (existing.endpoint || "") != endpoint ||
            (existing.region || "") != region ||
            existing.access_key_id != access_key_id ||
            Boolean(typed_secret);

        if (connection_changed) {
            throw new AppError(
                "Save the new key or service first, then rename the bucket in a second save: the copy has to read the old bucket with its current settings.",
            );
        }

        const state = await grabS3BucketState({ config, bucket });

        if (state == "denied" || state == "wrong_region" || state == "unreachable") {
            throw new AppError(
                state == "wrong_region"
                    ? `The bucket ${bucket} exists in another region.`
                    : `Couldn't use ${bucket}: it exists but this key can't open it, or the service can't be reached.`,
            );
        }

        if (state == "exists" && (await listS3Objects({ config, bucket, limit: 1 })).objects.length) {
            throw new AppError(
                `The bucket ${bucket} already has content. Pick a name that is free, or empty that bucket first: its content would be mixed with this one's.`,
            );
        }
    }

    let created_bucket = false;

    created_bucket = (await ensureS3Bucket({ config, bucket })).created;

    const write_problem = await checkS3Write({ config, bucket });

    if (write_problem) {
        if (created_bucket) await deleteS3Bucket({ config, bucket }).catch(() => {});

        throw new AppError(`The key can reach ${bucket} but can't write to it: ${write_problem}`);
    }

    const now = Date.now();
    const title = params.title?.trim() || bucket;
    const encrypted_secret = typed_secret ? await encrypt(typed_secret) : undefined;

    try {
        if (existing?.id) {
            await BunSQLite.update<BUN_SQLITE_COBBLE_S3_BUCKETS, (typeof BunSQLiteTables)[number]>({
                table: "s3_buckets",
                targetId: Number(existing.id),
                data: {
                    title,
                    provider: params.provider,
                    endpoint,
                    region,
                    access_key_id,
                    ...(encrypted_secret ? { secret_access_key: encrypted_secret } : {}),
                    enabled: params.enabled === false ? 0 : 1,
                    backups_enabled: params.backups_enabled === false ? 0 : 1,
                    backups_keep: Math.max(0, Math.floor(params.backups_keep ?? (Number(existing.backups_keep) || 10))),
                    ...(renaming ? { move_to: bucket, move_status: "copying" as const, move_error: "" } : {}),
                    updated_at: now,
                },
            });

            if (renaming) {
                void runS3BucketMove({ s3_bucket_id: Number(existing.id), user_id: params.user_id });
            }

            return { s3_bucket_id: Number(existing.id), moving: renaming, created_bucket };
        }

        const others = await BunSQLite.sql<{ n: number }>({ sql: `SELECT COUNT(*) AS n FROM s3_buckets`, values: [] });

        const inserted = await BunSQLite.insert<BUN_SQLITE_COBBLE_S3_BUCKETS, (typeof BunSQLiteTables)[number]>({
            table: "s3_buckets",
            data: [
                {
                    title,
                    provider: params.provider,
                    endpoint,
                    region,
                    bucket,
                    access_key_id,
                    secret_access_key: encrypted_secret,
                    is_primary: Number(others.payload?.[0]?.n) ? 0 : 1,
                    enabled: params.enabled === false ? 0 : 1,
                    backups_enabled: params.backups_enabled === false ? 0 : 1,
                    backups_keep: Math.max(0, Math.floor(params.backups_keep ?? 10)),
                    move_status: "idle",
                    created_by: Number(params.user_id),
                },
            ],
        });

        const id = Number(inserted.singleRes?.id || inserted.postInsertReturn?.insertId);

        if (!id) throw new AppError("Couldn't save the bucket.");

        return { s3_bucket_id: id, moving: false, created_bucket };
    } catch (error: unknown) {
        /**
         * Take back only a bucket this save made and that is still empty.
         */
        if (created_bucket && (!existing || renaming)) {
            await deleteS3Bucket({ config, bucket }).catch(() => {});
        }

        throw error;
    }
}
