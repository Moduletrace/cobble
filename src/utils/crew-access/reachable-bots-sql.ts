import type { CrewAccessParams, SqlCondition } from "./types";
import chatBotsSql from "./chat-bots-sql";
import workspaceBotLimitSql from "./workspace-bot-limit-sql";

/**
 * The bots a user reaches at all: the ones in their own chat
 * (`chatBotsSql`) plus, outside it, every worker attached to a workspace
 * they were added to (only the ones picked for them where their bots are
 * limited, `workspaceBotLimitSql`). The same condition `grabUserBot` applies, so a
 * picker built from it lists exactly the folders the resolver opens. The
 * coordinator is the super admin's alone.
 */
export default function reachableBotsSql({
    role,
    user_id,
    alias = "b",
}: CrewAccessParams): SqlCondition {
    const chat = chatBotsSql({ role, user_id, alias });

    if (role != "member") return chat;

    const limit = workspaceBotLimitSql({
        workspace: { sql: "wb.workspace_id" },
        bot: { sql: "wb.bot_id" },
        user: { sql: "wu.user_id" },
    });

    return {
        sql: `(${chat.sql} OR (${alias}.kind != 'coordinator' AND ${alias}.id IN (
            SELECT wb.bot_id FROM workspace_bots wb
            JOIN workspace_users wu ON wu.workspace_id = wb.workspace_id AND wu.user_id = ?
            JOIN workspaces w ON w.id = wb.workspace_id AND w.archived = 0
            WHERE ${limit.sql}
        )))`,
        values: [...chat.values, Number(user_id), ...limit.values],
    };
}
