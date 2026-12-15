import { ExtensionTables, type ExtensionKind } from "@/src/functions/backend/db/extensions/extension-tables";

type Params = {
    /**
     * Which kind: MCP servers, custom tools, skills or knowledgebases.
     */
    kind: ExtensionKind;
    bot_id: number | string;
    /**
     * The workspace the run is in: what's attached to it counts too.
     */
    workspace_id?: number | string | null;
};

/**
 * The enabled MCP servers, custom tools, skills or knowledgebases a bot gets on one run: those
 * attached to the bot, and in a workspace those attached to the
 * workspace. "Every bot" only decides what a bot is given (now and when
 * it's created, `attachToAllBots`, `attachDefaultExtensions`); one it
 * dropped stays dropped.
 *
 * `added_at` is when it reached this bot: the latest of its own creation
 * and its link to the bot or the workspace, so a skill made long ago and
 * given today reads as new. Bots were told "the new skills you just got"
 * with nothing to tell them which those were, and loaded the oldest.
 */
export default function botExtensionsSql({ kind, bot_id, workspace_id }: Params) {
    const { table, bot_link, workspace_link, column } = ExtensionTables[kind];

    return {
        sql: `SELECT x.*, MAX(
            COALESCE(x.created_at, 0),
            COALESCE((SELECT MAX(created_at) FROM ${bot_link} WHERE ${column} = x.id AND bot_id = ?), 0)
            ${workspace_id ? `, COALESCE((SELECT MAX(created_at) FROM ${workspace_link} WHERE ${column} = x.id AND workspace_id = ?), 0)` : ""}
        ) AS added_at FROM ${table} x WHERE x.enabled = 1 AND (
            x.id IN (SELECT ${column} FROM ${bot_link} WHERE bot_id = ?)
            ${workspace_id ? `OR x.id IN (SELECT ${column} FROM ${workspace_link} WHERE workspace_id = ?)` : ""}
        ) ORDER BY x.id ASC`,
        values: workspace_id
            ? [Number(bot_id), Number(workspace_id), Number(bot_id), Number(workspace_id)]
            : [Number(bot_id), Number(bot_id)],
    };
}
