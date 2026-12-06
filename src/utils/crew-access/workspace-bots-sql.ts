import type { CrewAccessParams, SqlCondition } from "./types";
import workspaceBotLimitSql from "./workspace-bot-limit-sql";

type Params = Pick<CrewAccessParams, "role" | "alias" | "user_id"> & {
    workspace_id: number | string;
};

/**
 * The bots of one workspace a user chats with there (check the user is in
 * the workspace first, `workspacesSql`): its workers, plus for the super
 * admin the coordinator, which works in every workspace. A member whose
 * bots are limited there gets only the ones picked for them
 * (`workspaceBotLimitSql`).
 */
export default function workspaceBotsSql({ role, user_id, workspace_id, alias = "b" }: Params): SqlCondition {
    const members = `${alias}.id IN (SELECT bot_id FROM workspace_bots WHERE workspace_id = ?)`;

    if (role == "super_admin") {
        return { sql: `(${alias}.kind = 'coordinator' OR ${members})`, values: [Number(workspace_id)] };
    }

    if (role == "admin") {
        return { sql: `(${alias}.kind != 'coordinator' AND ${members})`, values: [Number(workspace_id)] };
    }

    const limit = workspaceBotLimitSql({ workspace: workspace_id, bot: { sql: `${alias}.id` }, user: user_id });

    return {
        sql: `(${alias}.kind != 'coordinator' AND ${members} AND ${limit.sql})`,
        values: [Number(workspace_id), ...limit.values],
    };
}
