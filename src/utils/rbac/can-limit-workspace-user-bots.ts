import type { BUN_SQLITE_COBBLE_USER_TYPES } from "@/db/types/db";
import crewRole from "./crew-role";

type UserTypes = Pick<BUN_SQLITE_COBBLE_USER_TYPES, "user_type">[] | null;

type Params = {
    actor_user_types?: UserTypes;
    /**
     * The user whose bots in a workspace are being set.
     */
    target_user_types?: UserTypes;
};

/**
 * Whether the actor limits which bots a user chats with in a workspace
 * (`workspace_users.bots_limited`, `workspace_user_bots`): crew managers
 * only, and only for a member, since super admins and admins reach every
 * worker anyway.
 */
export default function canLimitWorkspaceUserBots({ actor_user_types, target_user_types }: Params): boolean {
    if (crewRole({ user_types: actor_user_types }) == "member") return false;

    return crewRole({ user_types: target_user_types }) == "member";
}
