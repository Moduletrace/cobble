import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_MEDIA } from "@/db/types/db";
import mediaColumns from "@/src/functions/backend/db/media/media-columns";

type Params = {
    media_id: number;
};

/**
 * One media row by id, without its extracted text (the columns a preview
 * needs). `null` when there is none.
 */
export default async function grabMediaById({ media_id }: Params): Promise<BUN_SQLITE_COBBLE_MEDIA | null> {
    if (!media_id) return null;

    const res = await BunSQLite.sql<BUN_SQLITE_COBBLE_MEDIA>({
        sql: `SELECT ${mediaColumns({ alias: "m" })} FROM media m WHERE m.id = ? LIMIT 1`,
        values: [media_id],
    });

    return res.payload?.[0] || null;
}
