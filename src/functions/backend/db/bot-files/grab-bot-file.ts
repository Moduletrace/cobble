import BunSQLite from "@moduletrace/bun-sqlite";
import type {
    BUN_SQLITE_COBBLE_BOT_FILES,
    BUN_SQLITE_COBBLE_MEDIA,
} from "@/db/types/db";
import mediaColumns from "@/src/functions/backend/db/media/media-columns";
import { canReachScope, type StorageScope } from "@/src/utils/storage-access";

type Params = {
    /**
     * The directories the run may touch (`grabStorageScopes`).
     */
    scopes: StorageScope[];
    /**
     * The catalog row's id.
     */
    file_id?: number | string | null;
    /**
     * Or the chat attachment it was copied from (`bot_files.media_id`): a
     * `[media:]` pill names that, not the saved file's id.
     */
    media_id?: number | string | null;
    /**
     * Or its path, with the directory it's in. Without one, the first of
     * the run's directories that has the path (its own comes first).
     */
    scope?: string | null;
    owner_id?: number | string | null;
    path?: string | null;
};

export type BotFileWithMedia = BUN_SQLITE_COBBLE_BOT_FILES & {
    media?: BUN_SQLITE_COBBLE_MEDIA | null;
};

/**
 * One bot file, only if it's in one of the run's directories, with its
 * `media` row when that still exists.
 */
export default async function grabBotFile({
    scopes,
    file_id,
    media_id,
    scope,
    owner_id,
    path,
}: Params): Promise<BotFileWithMedia | null> {
    /**
     * A directory named only by half (a scope with no owner) matches nothing
     * rather than any file with that path.
     */
    const named = Boolean(scope || owner_id != null);

    if (!file_id && !media_id && !(path && (!named || (scope && owner_id != null)))) return null;

    const res = file_id
        ? await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_FILES>({
              sql: `SELECT * FROM bot_files WHERE id = ? LIMIT 1`,
              values: [file_id],
          })
        : media_id
          ? await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_FILES>({
                sql: `SELECT * FROM bot_files WHERE media_id = ? LIMIT 1`,
                values: [media_id],
            })
          : named
            ? await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_FILES>({
                  sql: `SELECT * FROM bot_files WHERE scope = ? AND owner_id = ? AND path = ? LIMIT 1`,
                  values: [String(scope), Number(owner_id), String(path)],
              })
            : await BunSQLite.sql<BUN_SQLITE_COBBLE_BOT_FILES>({
                  sql: `SELECT * FROM bot_files WHERE path = ?`,
                  values: [String(path)],
              });

    const rows = res.payload || [];
    const file =
        file_id || media_id || named
            ? rows[0]
            : scopes
                  .map((it) => rows.find((row) => row.scope == it.scope && Number(row.owner_id) == Number(it.owner_id)))
                  .find(Boolean);

    if (!file?.id) return null;

    if (!canReachScope({ scopes, scope: file.scope as any, owner_id: file.owner_id! })) {
        return null;
    }

    const media = file.media_id
        ? await BunSQLite.sql<BUN_SQLITE_COBBLE_MEDIA>({
              sql: `SELECT ${mediaColumns({ alias: "m" })} FROM media m WHERE m.id = ? LIMIT 1`,
              values: [file.media_id],
          }).then((r) => r.payload?.[0] || null)
        : null;

    return { ...file, media };
}
