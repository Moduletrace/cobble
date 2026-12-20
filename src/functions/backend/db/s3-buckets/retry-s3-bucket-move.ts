import AppError from "@/src/utils/app-error";
import assertS3Manager from "./assert-s3-manager";
import grabS3BucketRow from "./grab-s3-bucket-row";
import runS3BucketMove from "./run-s3-bucket-move";

type Params = {
    user_id: number | string;
    s3_bucket_id: number | string;
};

/**
 * Runs a failed rename again from the start; the copy overwrites what it
 * wrote before.
 */
export default async function retryS3BucketMove({ user_id, s3_bucket_id }: Params) {
    await assertS3Manager({ user_id });

    const row = await grabS3BucketRow({ s3_bucket_id });

    if (row.move_status != "failed" || !row.move_to) {
        throw new AppError("There is no failed rename to run again.");
    }

    void runS3BucketMove({ s3_bucket_id: row.id!, user_id });
}
