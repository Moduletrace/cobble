import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_S3_BUCKETS } from "@/db/types/db";
import type { PublicS3Bucket } from "@/src/types";
import toPublicS3Bucket from "./to-public-s3-bucket";

/**
 * Every bucket (Settings > Storage), the primary first, each with the bots
 * and workspaces that reach it. Secrets are left out.
 */
export default async function grabS3Buckets(): Promise<PublicS3Bucket[]> {
    const [rows, bots, workspaces] = await Promise.all([
        BunSQLite.sql<BUN_SQLITE_COBBLE_S3_BUCKETS>({
            sql: `SELECT * FROM s3_buckets ORDER BY is_primary DESC, title COLLATE NOCASE ASC, id ASC`,
            values: [],
        }),
        BunSQLite.sql<{ s3_bucket_id: number; id: number; name: string }>({
            sql: `SELECT sbb.s3_bucket_id AS s3_bucket_id, b.id AS id, b.name AS name FROM s3_bucket_bots sbb
                JOIN bots b ON b.id = sbb.bot_id ORDER BY b.name COLLATE NOCASE ASC`,
            values: [],
        }),
        BunSQLite.sql<{ s3_bucket_id: number; id: number; name: string }>({
            sql: `SELECT sbw.s3_bucket_id AS s3_bucket_id, w.id AS id, w.name AS name FROM s3_bucket_workspaces sbw
                JOIN workspaces w ON w.id = sbw.workspace_id ORDER BY w.name COLLATE NOCASE ASC`,
            values: [],
        }),
    ]);

    return (rows.payload || []).map((row) =>
        toPublicS3Bucket({
            row,
            bots: (bots.payload || [])
                .filter((it) => it.s3_bucket_id == row.id)
                .map(({ id, name }) => ({ id, name })),
            workspaces: (workspaces.payload || [])
                .filter((it) => it.s3_bucket_id == row.id)
                .map(({ id, name }) => ({ id, name })),
        }),
    );
}
