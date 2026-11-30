import BunSQLite from "@moduletrace/bun-sqlite";

/**
 * Faces set before `bot_user_faces.workspace_id` existed say nothing of the
 * chat they came from, so a bot that needed the user in a workspace linked
 * to its own chat from the coordinator's Crew tab. A face that needs the
 * user or shows work takes the workspace of that bot's latest job for that
 * user. Faces set since then carry their own; one whose latest job was in
 * the bot's own chat stays null, so running it again changes nothing.
 */
export default async function migrateFaceWorkspaces() {
    const res = await BunSQLite.sql({
        sql: `UPDATE bot_user_faces SET workspace_id = (
                SELECT q.workspace_id FROM bots_queue q
                JOIN bot_sessions s ON s.id = q.session_id
                WHERE q.bot_id = bot_user_faces.bot_id AND s.user_id = bot_user_faces.user_id
                ORDER BY q.id DESC LIMIT 1
            )
            WHERE workspace_id IS NULL AND face IN ('needs-you', 'working')`,
    });

    if (!res.success) {
        throw new Error(`Couldn't place the existing bot faces: ${res.error}`);
    }
}
