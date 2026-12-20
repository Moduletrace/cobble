import { z } from "zod";
import { S3ProviderValues } from "@/src/dict/s3-dict";

const IdSchema = z.coerce.number().int().positive("Pick a bucket");

export const SaveS3BucketRequestSchema = z.object({
    s3_bucket_id: IdSchema.optional(),
    title: z.string().trim().max(80).optional(),
    provider: z.enum(S3ProviderValues as [string, ...string[]], "Pick the service"),
    endpoint: z.string().trim().max(300).optional(),
    region: z.string().trim().max(60).optional(),
    bucket: z.string().trim().max(63).optional(),
    access_key_id: z.string().trim().min(1, "The access key id is needed").max(300),
    secret_access_key: z.string().trim().max(500).optional(),
    enabled: z.boolean().optional(),
    backups_enabled: z.boolean().optional(),
    backups_keep: z.coerce.number().int().min(0).max(1000).optional(),
});

export const S3BucketIdRequestSchema = z.object({ s3_bucket_id: IdSchema });

export const SetS3BucketTargetsRequestSchema = z.object({
    s3_bucket_id: IdSchema,
    bot_ids: z.array(z.coerce.number().int().positive()).max(1000),
    workspace_ids: z.array(z.coerce.number().int().positive()).max(1000),
});

export const S3BackupRequestSchema = z.object({
    kind: z.enum(["db", "data"], "Pick the kind of backup"),
    name: z.string().trim().min(1).max(200),
});

/**
 * What the form's Test setup button sends: the connection fields as typed,
 * saved or not. A secret left empty on a saved bucket means the saved one.
 */
export const TestS3SetupRequestSchema = SaveS3BucketRequestSchema.pick({
    s3_bucket_id: true,
    provider: true,
    endpoint: true,
    region: true,
    bucket: true,
    access_key_id: true,
    secret_access_key: true,
});
