import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_S3_BUCKETS } from "@/db/types/db";

type Params = {
    bot_id: number | string;
    /**
     * The workspace the bot is working in: then its buckets are the
     * workspace's and nothing else, like its computers.
     */
    workspace_id?: number | string | null;
};

/**
 * The buckets a bot may use where it works, the primary first. In a
 * workspace, the ones given to the workspace; in its own chat, the ones
 * given to it and to the workspaces it belongs to; the coordinator reaches
 * all of them. Off buckets and ones being renamed are left out: nothing may
 * write into a bucket while it is copied.
 */
export default async function grabBotS3Buckets({ bot_id, workspace_id }: Params) {
    const usable = `b.enabled = 1 AND b.move_status != 'copying'`;
    const coordinator = `(SELECT kind FROM bots WHERE id = ?) = 'coordinator'`;

    const res = workspace_id
        ? await BunSQLite.sql<BUN_SQLITE_COBBLE_S3_BUCKETS>({
              sql: `SELECT b.* FROM s3_buckets b
                  WHERE ${usable}
                  AND (${coordinator} OR b.id IN (
                      SELECT sbw.s3_bucket_id FROM s3_bucket_workspaces sbw
                      JOIN workspace_bots wb ON wb.workspace_id = sbw.workspace_id AND wb.bot_id = ?
                      WHERE sbw.workspace_id = ?
                  ))
                  ORDER BY b.is_primary DESC, b.id ASC`,
              values: [bot_id, Number(bot_id), Number(workspace_id)],
          })
        : await BunSQLite.sql<BUN_SQLITE_COBBLE_S3_BUCKETS>({
              sql: `SELECT b.* FROM s3_buckets b
                  WHERE ${usable}
                  AND (${coordinator}
                      OR b.id IN (SELECT s3_bucket_id FROM s3_bucket_bots WHERE bot_id = ?)
                      OR b.id IN (
                          SELECT sbw.s3_bucket_id FROM s3_bucket_workspaces sbw
                          JOIN workspaces w ON w.id = sbw.workspace_id AND w.archived = 0
                          JOIN workspace_bots wb ON wb.workspace_id = w.id AND wb.bot_id = ?
                      ))
                  ORDER BY b.is_primary DESC, b.id ASC`,
              values: [bot_id, Number(bot_id), Number(bot_id)],
          });

    return res.payload || [];
}
