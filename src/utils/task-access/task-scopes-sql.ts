import chatBotsSql from "../crew-access/chat-bots-sql";
import workspaceBotLimitSql from "../crew-access/workspace-bot-limit-sql";
import workspacesSql from "../crew-access/workspaces-sql";
import type { SqlCondition, TaskScopeSqlParams } from "./types";

/**
 * The tasks a user sees: the own list of a bot they chat with in its own
 * chat, and every task of a workspace they're in, whichever bot there has
 * it (a member whose bots are limited there sees the workspace-wide ones
 * and those of the bots picked for them, `workspaceBotLimitSql`). Matches the crew access rules exactly, so a task can't be seen where
 * the bot or workspace cannot.
 */
export default function taskScopesSql({
    role,
    user_id,
    alias = "t",
}: TaskScopeSqlParams): SqlCondition {
    const bots = chatBotsSql({ role, user_id, alias: "tb" });
    const workspaces = workspacesSql({ role, user_id, alias: "tw" });
    const limit =
        role == "member"
            ? workspaceBotLimitSql({
                  workspace: { sql: `${alias}.workspace_id` },
                  bot: { sql: `${alias}.bot_id` },
                  user: user_id,
              })
            : null;
    const limited = limit ? ` AND (${alias}.bot_id IS NULL OR ${limit.sql})` : ``;

    return {
        sql: `(
            (${alias}.workspace_id IS NULL AND ${alias}.bot_id IN (SELECT tb.id FROM bots tb WHERE ${bots.sql}))
            OR (${alias}.workspace_id IS NOT NULL AND ${alias}.workspace_id IN (SELECT tw.id FROM workspaces tw WHERE ${workspaces.sql})${limited})
        )`,
        values: [...bots.values, ...workspaces.values, ...(limit?.values || [])],
    };
}
