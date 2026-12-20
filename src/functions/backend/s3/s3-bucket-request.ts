import signS3Request from "@/src/utils/s3/sign-s3-request";
import s3Endpoint, { s3SigningRegion } from "./s3-endpoint";
import type { S3Config } from "./s3-types";

type Params = {
    config: S3Config;
    bucket: string;
    method: "HEAD" | "PUT" | "DELETE";
    body?: string;
};

const TimeoutMs = 30_000;

/**
 * A request about a bucket itself (create, head, delete), which Bun's S3
 * client has no call for. Returns the response untouched: the callers read
 * the status, since 404 and 403 mean different things here.
 */
export default async function s3BucketRequest({ config, bucket, method, body = "" }: Params) {
    const url = new URL(`${s3Endpoint({ config })}/${bucket}`);

    const { host: _host, ...headers } = signS3Request({
        method,
        url,
        region: s3SigningRegion({ config }),
        access_key_id: config.access_key_id,
        secret_access_key: config.secret_access_key,
        body,
    });

    return await fetch(url, {
        method,
        headers,
        body: body || undefined,
        redirect: "manual",
        signal: AbortSignal.timeout(TimeoutMs),
    });
}
