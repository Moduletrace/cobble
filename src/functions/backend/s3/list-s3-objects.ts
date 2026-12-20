import makeS3Client from "./make-s3-client";
import type { S3Config, S3ObjectInfo } from "./s3-types";

type Params = {
    config: S3Config;
    bucket: string;
    prefix?: string;
    /**
     * Stop after this many (default: everything).
     */
    limit?: number;
    /**
     * Group keys below the prefix at this character, like folders.
     */
    delimiter?: string;
};

/**
 * The objects under a prefix, paged until `limit` or the end. A bucket's
 * worth of keys is read a thousand at a time.
 */
export default async function listS3Objects({
    config,
    bucket,
    prefix,
    limit = Infinity,
    delimiter,
}: Params): Promise<{ objects: S3ObjectInfo[]; folders: string[]; truncated: boolean }> {
    const client = makeS3Client({ config, bucket });
    const objects: S3ObjectInfo[] = [];
    const folders: string[] = [];
    let token: string | undefined;

    for (;;) {
        const page = await client.list({
            prefix: prefix || undefined,
            delimiter,
            maxKeys: Math.min(1000, limit - objects.length),
            continuationToken: token,
        });

        for (const item of page.contents || []) {
            objects.push({ key: item.key, size: Number(item.size) || 0, last_modified: item.lastModified || null });
        }

        for (const item of page.commonPrefixes || []) folders.push(item.prefix);

        if (!page.isTruncated || objects.length >= limit) {
            return { objects, folders, truncated: Boolean(page.isTruncated) && objects.length >= limit };
        }

        token = page.nextContinuationToken;

        if (!token) return { objects, folders, truncated: false };
    }
}
