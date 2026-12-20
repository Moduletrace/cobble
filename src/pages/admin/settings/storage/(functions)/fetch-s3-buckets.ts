import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import type { PublicS3Bucket } from "@/src/types";

/**
 * Every bucket with who reaches it and how a rename stands.
 */
export default async function fetchS3Buckets() {
    return await fetchApi<Record<string, never>, APIResponseObject<PublicS3Bucket>>(
        `/api/admin/s3-buckets/grab-s3-buckets`,
        { method: "GET" },
    );
}
