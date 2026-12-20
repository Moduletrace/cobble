import setPrimaryS3Bucket from "@/src/functions/backend/db/s3-buckets/set-primary-s3-bucket";
import s3AdminRoute from "@/src/functions/backend/s3/s3-admin-route";
import { S3BucketIdRequestSchema } from "@/src/schemas/s3-bucket-schema";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Makes a bucket the primary one: where backups go and what bots use when
 * they name none.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<Record<string, unknown>>> = async ({ req, body }) =>
    s3AdminRoute({
        req,
        body,
        method: "POST",
        schema: S3BucketIdRequestSchema,
        run: async ({ user_id, data }) => {
            await setPrimaryS3Bucket({ user_id, s3_bucket_id: data.s3_bucket_id });
        },
    });
