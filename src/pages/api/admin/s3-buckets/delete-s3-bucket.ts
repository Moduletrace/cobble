import deleteS3BucketEntry from "@/src/functions/backend/db/s3-buckets/delete-s3-bucket-entry";
import s3AdminRoute from "@/src/functions/backend/s3/s3-admin-route";
import logEvent from "@/src/functions/backend/logger";
import { S3BucketIdRequestSchema } from "@/src/schemas/s3-bucket-schema";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Forgets a bucket. The bucket and its content stay at the service.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<Record<string, unknown>>> = async ({ req, body }) =>
    s3AdminRoute({
        req,
        body,
        method: "POST",
        schema: S3BucketIdRequestSchema,
        run: async ({ user_id, data }) => {
            await deleteS3BucketEntry({ user_id, s3_bucket_id: data.s3_bucket_id });

            await logEvent({
                title: `S3 bucket removed`,
                category: "system",
                user_id,
                plain_text: `S3 bucket #${data.s3_bucket_id} was removed from Cobble. Its content stays at the service.`,
            }).catch(() => {});

            return { msg: `Removed. The bucket and what is in it are still at the service.` };
        },
    });
