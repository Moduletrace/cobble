import BunSQLite from "@moduletrace/bun-sqlite";
import AppError from "@/src/utils/app-error";
import assertS3Manager from "./assert-s3-manager";
import grabS3BucketRow from "./grab-s3-bucket-row";

type Params = {
    user_id: number | string;
    s3_bucket_id: number | string;
    /**
     * Exactly these bots reach the bucket directly afterwards.
     */
    bot_ids: number[];
    /**
     * Every bot in exactly these workspaces reaches it.
     */
    workspace_ids: number[];
};

/**
 * Sets who gets a bucket: the bots and workspaces picked, like computers'
 * grants (`bot_computers`, `workspace_computers`). The coordinator always
 * reaches every bucket. Super admins only, since a bucket costs money and
 * may hold what the install keeps.
 */
export default async function setS3BucketTargets({ user_id, s3_bucket_id, bot_ids, workspace_ids }: Params) {
    await assertS3Manager({ user_id });

    const bucket = await grabS3BucketRow({ s3_bucket_id });
    const bucket_id = Number(bucket.id);

    for (const { table, column, target, ids, noun } of [
        { table: "s3_bucket_bots", column: "bot_id", target: "bots", ids: bot_ids, noun: "bot" },
        { table: "s3_bucket_workspaces", column: "workspace_id", target: "workspaces", ids: workspace_ids, noun: "workspace" },
    ]) {
        const wanted = [...new Set(ids.map(Number))];

        if (wanted.length) {
            const found = await BunSQLite.sql<{ id: number }>({
                sql: `SELECT id FROM ${target} WHERE id IN (${wanted.map(() => "?").join(",")})`,
                values: wanted,
            });

            if ((found.payload || []).length != wanted.length) throw new AppError(`One of those ${noun}s isn't there.`);
        }

        await BunSQLite.sql({
            sql: wanted.length
                ? `DELETE FROM ${table} WHERE s3_bucket_id = ? AND ${column} NOT IN (${wanted.map(() => "?").join(",")})`
                : `DELETE FROM ${table} WHERE s3_bucket_id = ?`,
            values: [bucket_id, ...wanted],
        });

        const now = Date.now();

        for (const id of wanted) {
            await BunSQLite.sql({
                sql: `INSERT OR IGNORE INTO ${table} (${column}, s3_bucket_id, created_at, updated_at) VALUES (?, ?, ?, ?)`,
                values: [id, bucket_id, now, now],
            });
        }
    }
}
