import grabDefaultS3BucketName from "@/src/functions/backend/db/s3-buckets/grab-default-s3-bucket-name";
import grabS3BucketConfig from "@/src/functions/backend/db/s3-buckets/grab-s3-bucket-config";
import grabS3BucketRow from "@/src/functions/backend/db/s3-buckets/grab-s3-bucket-row";
import s3AdminRoute from "@/src/functions/backend/s3/s3-admin-route";
import s3Endpoint from "@/src/functions/backend/s3/s3-endpoint";
import testS3Setup, { type S3SetupStep } from "@/src/functions/backend/s3/test-s3-setup";
import type { S3Provider } from "@/src/dict/s3-dict";
import { TestS3SetupRequestSchema } from "@/src/schemas/s3-bucket-schema";
import AppError from "@/src/utils/app-error";
import s3BucketNameProblem from "@/src/utils/s3/s3-bucket-name-problem";
import type { APIResponseObject, BunextAPIRouteHandler } from "@moduletrace/bunext/types";

/**
 * Tries the form's values as they are, saved or not, and answers each step
 * (service, key, read, write) with what it found. Creates nothing.
 */
export const handler: BunextAPIRouteHandler<APIResponseObject<{ ok: boolean; steps: S3SetupStep[] }>> = async ({ req, body }) =>
    s3AdminRoute<typeof TestS3SetupRequestSchema, { ok: boolean; steps: S3SetupStep[] }>({
        req,
        body,
        method: "POST",
        schema: TestS3SetupRequestSchema,
        run: async ({ data }) => {
            const saved = data.s3_bucket_id ? await grabS3BucketRow({ s3_bucket_id: data.s3_bucket_id }) : null;
            const secret = data.secret_access_key?.trim() || (saved ? (await grabS3BucketConfig({ row: saved })).secret_access_key : "");

            if (!secret) throw new AppError("Type the secret access key to test it.");

            const region = data.region?.trim() || (data.provider == "r2" ? "auto" : "us-east-1");
            const config = {
                provider: data.provider as S3Provider,
                endpoint: data.endpoint?.trim() || "",
                region,
                access_key_id: data.access_key_id,
                secret_access_key: secret,
            };

            s3Endpoint({ config });

            const bucket = (data.bucket?.trim() || saved?.bucket || (await grabDefaultS3BucketName())).toLowerCase();
            const problem = s3BucketNameProblem({ name: bucket });

            if (problem) throw new AppError(problem);

            return { singleRes: await testS3Setup({ config, bucket }) };
        },
    });
