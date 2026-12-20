import grabS3BucketConfig from "@/src/functions/backend/db/s3-buckets/grab-s3-bucket-config";
import grabS3BucketRow from "@/src/functions/backend/db/s3-buckets/grab-s3-bucket-row";
import AppError from "@/src/utils/app-error";
import checkS3Write from "@/src/functions/backend/s3/check-s3-write";
import grabS3BucketState from "@/src/functions/backend/s3/grab-s3-bucket-state";
import s3AdminRoute from "@/src/functions/backend/s3/s3-admin-route";
import { S3BucketIdRequestSchema } from "@/src/schemas/s3-bucket-schema";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Checks that a saved bucket can be reached with its key.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<Record<string, unknown>>> = async ({ req, body }) =>
    s3AdminRoute({
        req,
        body,
        method: "POST",
        schema: S3BucketIdRequestSchema,
        run: async ({ data }) => {
            const row = await grabS3BucketRow({ s3_bucket_id: data.s3_bucket_id });
            const state = await grabS3BucketState({ config: await grabS3BucketConfig({ row }), bucket: row.bucket || "" });

            if (state == "exists") {
                const problem = await checkS3Write({ config: await grabS3BucketConfig({ row }), bucket: row.bucket || "" });

                if (problem) throw new AppError(`${row.bucket} is reachable but the key can't write to it: ${problem}`);
            }

            const msg: Record<typeof state, string> = {
                exists: `${row.bucket} is reachable.`,
                missing: `${row.bucket} isn't there any more. Save the bucket again to create it.`,
                denied: `The service answered, but this key can't open ${row.bucket}.`,
                wrong_region: `${row.bucket} is in another region than the one set.`,
                unreachable: `Couldn't reach the service.`,
            };

            return { msg: state == "exists" ? `${row.bucket} is reachable and writable.` : msg[state], singleRes: { state, writable: state == "exists" } };
        },
    });
