import type { SqlCondition } from "./types";

/**
 * A SQL expression (a column like `wb.bot_id`) or a value, bound as `?`.
 */
type Operand = { sql: string } | number | string;

type Params = {
    workspace: Operand;
    bot: Operand;
    user: Operand;
};

/**
 * Whether a member may chat with one bot in a workspace: always, unless
 * their `workspace_users.bots_limited` is on, and then only with the bots
 * picked for them there (`workspace_user_bots`). Only members are ever
 * limited: callers apply it to members alone, since an admin reaches every
 * worker whatever a row left from when they were a member says.
 */
export default function workspaceBotLimitSql({ workspace, bot, user }: Params): SqlCondition {
    const values: (string | number)[] = [];

    const operand = (value: Operand) => {
        if (typeof value == "object") return value.sql;
        values.push(Number(value));
        return "?";
    };

    const limited_workspace = operand(workspace);
    const limited_user = operand(user);
    const picked_workspace = operand(workspace);
    const picked_user = operand(user);
    const picked_bot = operand(bot);

    return {
        sql: `(NOT EXISTS (
                SELECT 1 FROM workspace_users lim
                WHERE lim.workspace_id = ${limited_workspace} AND lim.user_id = ${limited_user} AND lim.bots_limited = 1
            ) OR EXISTS (
                SELECT 1 FROM workspace_user_bots lub
                WHERE lub.workspace_id = ${picked_workspace} AND lub.user_id = ${picked_user} AND lub.bot_id = ${picked_bot}
            ))`,
        values,
    };
}
