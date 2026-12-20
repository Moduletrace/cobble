import type { S3Provider } from "@/src/dict/s3-dict";

/**
 * What it takes to reach one service with one key. The secret is plain
 * here, so a value of this type never leaves the server.
 */
export type S3Config = {
    provider: S3Provider;
    endpoint?: string | null;
    region?: string | null;
    access_key_id: string;
    secret_access_key: string;
};

export type S3ObjectInfo = {
    key: string;
    size: number;
    last_modified?: string | null;
};
