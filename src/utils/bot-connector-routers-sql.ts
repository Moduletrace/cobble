type Params = {
    bot_id: number | string;
    /**
     * The user the run is for: a bot-level attachment only reaches theirs.
     */
    user_id: number | string;
    /**
     * The workspace the run is in: a router given to it reaches every run
     * there, whoever runs it.
     */
    workspace_id?: number | string | null;
};

/**
 * The enabled routers one run reaches, the way an app does: every bot
 * (`all_bots`), the run's workspace, or this user's own attachment to this
 * bot. Another user's attachment never shows here, even on the same bot.
 */
export default function botConnectorRoutersSql({ bot_id, user_id, workspace_id }: Params) {
    return {
        sql: `SELECT r.* FROM connector_routers r WHERE r.enabled = 1 AND (
            r.all_bots = 1
            ${workspace_id ? `OR r.id IN (SELECT router_id FROM workspace_connector_routers WHERE workspace_id = ?)` : ""}
            OR r.id IN (SELECT router_id FROM bot_connector_routers WHERE bot_id = ? AND user_id = ?)
        ) ORDER BY r.id ASC`,
        values: workspace_id
            ? [Number(workspace_id), Number(bot_id), Number(user_id)]
            : [Number(bot_id), Number(user_id)],
    };
}
