import setS3BucketTargets from "@/src/functions/backend/db/s3-buckets/set-s3-bucket-targets";
import grabS3Buckets from "@/src/functions/backend/db/s3-buckets/grab-s3-buckets";
import s3AdminRoute from "@/src/functions/backend/s3/s3-admin-route";
import { SetS3BucketTargetsRequestSchema } from "@/src/schemas/s3-bucket-schema";
import type { PublicS3Bucket } from "@/src/types";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Sets which bots and workspaces get a bucket ("Who gets it"). Answers
 * with the bucket as it is now.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<PublicS3Bucket>> = async ({ req, body }) =>
    s3AdminRoute<typeof SetS3BucketTargetsRequestSchema, PublicS3Bucket>({
        req,
        body,
        method: "POST",
        schema: SetS3BucketTargetsRequestSchema,
        run: async ({ user_id, data }) => {
            await setS3BucketTargets({ user_id, ...data });

            return {
                singleRes: (await grabS3Buckets()).find((bucket) => bucket.id == data.s3_bucket_id),
                msg: "Saved who gets it.",
            };
        },
    });
