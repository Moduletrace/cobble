import saveS3Bucket from "@/src/functions/backend/db/s3-buckets/save-s3-bucket";
import s3AdminRoute from "@/src/functions/backend/s3/s3-admin-route";
import logEvent from "@/src/functions/backend/logger";
import { SaveS3BucketRequestSchema } from "@/src/schemas/s3-bucket-schema";
import type { SaveS3BucketResult } from "@/src/functions/backend/db/s3-buckets/save-s3-bucket";
import type { S3Provider } from "@/src/dict/s3-dict";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Adds or updates a bucket. The service is reached first (the bucket is
 * created when it isn't there); a new name on an existing bucket starts a
 * checked copy in the background.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<SaveS3BucketResult>> = async ({ req, body }) =>
    s3AdminRoute<typeof SaveS3BucketRequestSchema, SaveS3BucketResult>({
        req,
        body,
        method: "POST",
        schema: SaveS3BucketRequestSchema,
        run: async ({ user_id, data }) => {
            const result = await saveS3Bucket({ ...data, provider: data.provider as S3Provider, user_id });

            await logEvent({
                title: data.s3_bucket_id ? `S3 bucket updated` : `S3 bucket added`,
                category: "system",
                user_id,
                plain_text: `S3 bucket #${result.s3_bucket_id} was ${data.s3_bucket_id ? "updated" : "added"}${result.moving ? " and is being copied to its new name" : ""}.`,
                metadata: { s3_bucket_id: result.s3_bucket_id },
            }).catch(() => {});

            return {
                singleRes: result,
                msg: result.moving
                    ? `The content is being copied to the new bucket. The old one is deleted once the copy is checked.`
                    : result.created_bucket
                      ? `Saved. The bucket was created.`
                      : `Saved.`,
            };
        },
    });
