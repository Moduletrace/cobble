import cancelS3BucketMove from "@/src/functions/backend/db/s3-buckets/cancel-s3-bucket-move";
import s3AdminRoute from "@/src/functions/backend/s3/s3-admin-route";
import { S3BucketIdRequestSchema } from "@/src/schemas/s3-bucket-schema";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Gives up a failed rename: the bucket keeps its old name and content.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<Record<string, unknown>>> = async ({ req, body }) =>
    s3AdminRoute({
        req,
        body,
        method: "POST",
        schema: S3BucketIdRequestSchema,
        run: async ({ user_id, data }) => {
            await cancelS3BucketMove({ user_id, s3_bucket_id: data.s3_bucket_id });
        },
    });
