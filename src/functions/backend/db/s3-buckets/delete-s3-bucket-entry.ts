import BunSQLite from "@moduletrace/bun-sqlite";
import AppError from "@/src/utils/app-error";
import assertS3Manager from "./assert-s3-manager";
import grabS3BucketRow from "./grab-s3-bucket-row";

type Params = {
    user_id: number | string;
    s3_bucket_id: number | string;
};

/**
 * Removes a bucket from Cobble. The bucket itself and everything in it stay
 * at the service: this forgets the key and the access given, nothing else.
 * Foreign keys are off outside the server, so the access rows go too.
 */
export default async function deleteS3BucketEntry({ user_id, s3_bucket_id }: Params) {
    await assertS3Manager({ user_id });

    const row = await grabS3BucketRow({ s3_bucket_id });

    if (row.move_status == "copying") {
        throw new AppError("This bucket is being copied to its new name. Wait for that to finish.");
    }

    await BunSQLite.sql({ sql: `DELETE FROM s3_bucket_bots WHERE s3_bucket_id = ?`, values: [Number(row.id)] });
    await BunSQLite.sql({ sql: `DELETE FROM s3_bucket_workspaces WHERE s3_bucket_id = ?`, values: [Number(row.id)] });
    await BunSQLite.sql({ sql: `DELETE FROM s3_buckets WHERE id = ?`, values: [Number(row.id)] });
}
