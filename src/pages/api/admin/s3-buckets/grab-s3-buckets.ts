import grabS3Buckets from "@/src/functions/backend/db/s3-buckets/grab-s3-buckets";
import s3AdminRoute from "@/src/functions/backend/s3/s3-admin-route";
import type { PublicS3Bucket } from "@/src/types";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Every bucket with who reaches it, for Settings > Storage while a rename
 * copies.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<PublicS3Bucket>> = async ({ req, body }) =>
    s3AdminRoute<never, PublicS3Bucket>({
        req,
        body,
        method: "GET",
        run: async () => ({ payload: await grabS3Buckets() }),
    });
