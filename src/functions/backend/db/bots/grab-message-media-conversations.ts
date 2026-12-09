import BunSQLite from "@moduletrace/bun-sqlite";

type Params = {
    media_id: number;
};

type Conversation = {
    bot_id: number | null;
    workspace_id: number | null;
};

/**
 * The conversations a chat attachment was sent in: the distinct
 * `(bot_id, workspace_id)` of the messages carrying it. A `[media:]` pill
 * resolves through these, so only a user who reaches one of them can open
 * the file it names.
 */
export default async function grabMessageMediaConversations({ media_id }: Params): Promise<Conversation[]> {
    if (!media_id) return [];

    const res = await BunSQLite.sql<Conversation>({
        sql: `SELECT DISTINCT m.bot_id, m.workspace_id FROM bot_message_media l
            JOIN bot_messages m ON m.id = l.message_id
            WHERE l.media_id = ?`,
        values: [media_id],
    });

    return (res.payload || []).map((row) => ({
        bot_id: row.bot_id ? Number(row.bot_id) : null,
        workspace_id: row.workspace_id ? Number(row.workspace_id) : null,
    }));
}
