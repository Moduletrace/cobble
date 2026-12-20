import BunSQLite from "@moduletrace/bun-sqlite";
import type { BotDelegation } from "@/src/types";

type Params = {
    session_id: number | string;
    user_id: number | string;
};

type Row = {
    id: number;
    title: string | null;
    status: string;
    target_bot_id: number;
    session_id: number | null;
    name: string | null;
    kind: string | null;
    color: string | null;
    stone: string | null;
    hue: string | null;
    image_media_id: number | null;
};

/**
 * The work this conversation handed to other bots that is still open: crew
 * requests and hand-overs (`bot_asks`) made from the session, waiting on the
 * coordinator's gate or being worked. The end of the thread names who has
 * each one, so a bot that has passed its work on doesn't look idle.
 */
export default async function grabSessionDelegations({ session_id, user_id }: Params): Promise<BotDelegation[]> {
    const res = await BunSQLite.sql<Row>({
        sql: `SELECT a.id, a.title, a.status, a.target_bot_id, a.session_id,
                   b.name, b.kind, b.color, b.stone, b.hue, b.image_media_id
            FROM bot_asks a
            JOIN bots b ON b.id = a.target_bot_id
            WHERE a.origin_session_id = ? AND a.user_id = ?
                AND a.status IN ('pending', 'working')
            ORDER BY a.id ASC`,
        values: [session_id, user_id],
    });

    return (res.payload || []).map((row) => ({
        ask_id: Number(row.id),
        title: row.title || null,
        status: row.status == "pending" ? "pending" : "working",
        target_bot_id: Number(row.target_bot_id),
        target_name: row.name || null,
        target_kind: row.kind || null,
        target_color: row.color || null,
        target_stone: row.stone || null,
        target_hue: row.hue || null,
        target_image_media_id: Number(row.image_media_id) || null,
        session_id: Number(row.session_id) || null,
    }));
}
