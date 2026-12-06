import BunSQLite from "@moduletrace/bun-sqlite";
import AppError from "@/src/utils/app-error";
import canLimitWorkspaceUserBots from "@/src/utils/rbac/can-limit-workspace-user-bots";
import grabUsers from "../users/grab-users";
import grabUserTypes from "../users/grab-user-types";

type Params = {
    /**
     * Who sets it: a crew manager (`canLimitWorkspaceUserBots`).
     */
    actor_user_id: number | string;
    workspace_id: number | string;
    /**
     * Whose bots they are: a member added to the workspace.
     */
    user_id: number | string;
    /**
     * False: every worker in the workspace, the picks cleared.
     */
    limited: boolean;
    /**
     * The workers they chat with there when `limited`. Ids that aren't
     * workers in the workspace are dropped.
     */
    bot_ids: number[];
};

export type WorkspaceUserBots = {
    limited: boolean;
    bot_ids: number[];
};

/**
 * Sets which bots a member chats with in one workspace: every worker
 * there, or only the ones picked. Checks the actor may, and that the user
 * is a member added to the workspace. Returns what was saved.
 */
export default async function setWorkspaceUserBots({
    actor_user_id,
    workspace_id,
    user_id,
    limited,
    bot_ids,
}: Params): Promise<WorkspaceUserBots> {
    const [actor_user_types, target_user_types] = await Promise.all([
        grabUserTypes({ user_id: actor_user_id }),
        grabUserTypes({ user_id }),
    ]);

    if (!canLimitWorkspaceUserBots({ actor_user_types, target_user_types })) {
        throw new AppError(
            target_user_types.some((type) => type.user_type == "super_admin" || type.user_type == "admin")
                ? `Super admins and admins chat with every bot in a workspace.`
                : `Only an admin can do that.`,
        );
    }

    const target = (await grabUsers({ user_id })).singleRes;

    if (!target?.id) {
        throw new AppError(`There's no such user.`);
    }

    const membership = (
        await BunSQLite.sql<{ id: number }>({
            sql: `SELECT wu.id FROM workspace_users wu JOIN workspaces w ON w.id = wu.workspace_id
                WHERE wu.workspace_id = ? AND wu.user_id = ? LIMIT 1`,
            values: [workspace_id, target.id],
        })
    ).payload?.[0];

    if (!membership?.id) {
        throw new AppError(`${target.first_name || "This user"} isn't in that workspace.`);
    }

    const picked = limited
        ? (
              await BunSQLite.sql<{ id: number }>({
                  sql: `SELECT b.id FROM bots b JOIN workspace_bots wb ON wb.bot_id = b.id AND wb.workspace_id = ?
                    WHERE b.kind = 'worker' AND b.id IN (${bot_ids.map(() => "?").join(", ") || "NULL"})`,
                  values: [workspace_id, ...bot_ids],
              })
          ).payload?.map((row) => Number(row.id)) || []
        : [];

    const now = Date.now();

    await BunSQLite.sql({
        sql: `DELETE FROM workspace_user_bots WHERE workspace_id = ? AND user_id = ?`,
        values: [workspace_id, target.id],
    });

    for (const bot_id of picked) {
        await BunSQLite.sql({
            sql: `INSERT OR IGNORE INTO workspace_user_bots (created_at, updated_at, workspace_id, user_id, bot_id)
                VALUES (?, ?, ?, ?, ?)`,
            values: [now, now, workspace_id, target.id, bot_id],
        });
    }

    const res = await BunSQLite.sql({
        sql: `UPDATE workspace_users SET bots_limited = ?, updated_at = ? WHERE id = ?`,
        values: [limited ? 1 : 0, now, membership.id],
    });

    if (!res.success) {
        throw new Error(`Couldn't save their bots: ${res.error}`);
    }

    return { limited, bot_ids: picked };
}
