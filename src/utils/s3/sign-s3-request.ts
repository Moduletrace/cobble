import { createHash, createHmac } from "crypto";

type Params = {
    method: string;
    url: URL;
    region: string;
    access_key_id: string;
    secret_access_key: string;
    body?: string;
    /**
     * Sent as the payload hash instead of the body's, e.g. UNSIGNED-PAYLOAD.
     */
    payload_hash?: string;
    /**
     * Fixed for tests.
     */
    now?: Date;
};

function hmac(key: Buffer | string, data: string) {
    return createHmac("sha256", key).update(data).digest();
}

/**
 * The headers of an AWS Signature V4 request with a small or empty body: the
 * bucket calls (create, head, delete) Bun's own S3 client has no method for.
 * Objects go through `Bun.S3Client`.
 */
export default function signS3Request({
    method,
    url,
    region,
    access_key_id,
    secret_access_key,
    body = "",
    payload_hash: given_hash,
    now = new Date(),
}: Params) {
    const amz_date = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const date = amz_date.slice(0, 8);
    const payload_hash = given_hash || createHash("sha256").update(body).digest("hex");

    const headers: Record<string, string> = {
        host: url.host,
        "x-amz-content-sha256": payload_hash,
        "x-amz-date": amz_date,
    };

    const signed_names = Object.keys(headers).sort();
    const canonical_headers = signed_names.map((name) => `${name}:${headers[name]}\n`).join("");
    const canonical_query = [...url.searchParams.entries()]
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
        .join("&");

    const canonical_request = [
        method,
        url.pathname || "/",
        canonical_query,
        canonical_headers,
        signed_names.join(";"),
        payload_hash,
    ].join("\n");

    const scope = `${date}/${region}/s3/aws4_request`;
    const string_to_sign = [
        "AWS4-HMAC-SHA256",
        amz_date,
        scope,
        createHash("sha256").update(canonical_request).digest("hex"),
    ].join("\n");

    const signing_key = hmac(hmac(hmac(hmac(`AWS4${secret_access_key}`, date), region), "s3"), "aws4_request");
    const signature = createHmac("sha256", signing_key).update(string_to_sign).digest("hex");

    const signed: Record<string, string> = {
        ...headers,
        authorization: `AWS4-HMAC-SHA256 Credential=${access_key_id}/${scope}, SignedHeaders=${signed_names.join(";")}, Signature=${signature}`,
    };

    return signed;
}
