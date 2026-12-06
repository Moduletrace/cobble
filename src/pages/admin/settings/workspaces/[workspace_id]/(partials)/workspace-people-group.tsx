import { useState } from "react";
import WorkspaceUserRoleModal from "@/src/components/general/workspace-user-role-modal";
import type { BUN_SQLITE_COBBLE_USER_TYPES } from "@/db/types/db";
import type { BotWithLastMessage, WorkspacePerson } from "@/src/types";
import parseUserTypes from "@/src/utils/parse-user-types";
import personName from "@/src/utils/person-name";
import canLimitWorkspaceUserBots from "@/src/utils/rbac/can-limit-workspace-user-bots";
import canSetWorkspaceUserRole from "@/src/utils/rbac/can-set-workspace-user-role";
import SettingsGroup from "../../../(partials)/settings-group";
import SettingsList from "../../../(partials)/settings-list";
import WorkspacePersonBotsModal from "./workspace-person-bots-modal";
import WorkspacePersonRow from "./workspace-person-row";

type Props = {
    workspace_id: number;
    workspace_name: string;
    /**
     * Everyone who works here (`grabWorkspacePeople`).
     */
    people: WorkspacePerson[];
    /**
     * The workspace's crew, whose workers a member can be limited to.
     */
    bots: BotWithLastMessage[];
    actor_user_id?: number | string | "";
    actor_user_types?: BUN_SQLITE_COBBLE_USER_TYPES[] | null;
};

/**
 * Who works in this workspace and each one's role here, which every bot
 * here reads when it works for them. Super admins and admins work in every
 * workspace; members are added on their own settings page, and can be
 * limited to some of its bots here. Only the super admin sets a super
 * admin's role.
 */
export default function WorkspacePeopleGroup({
    workspace_id,
    workspace_name,
    people: initial,
    bots,
    actor_user_id,
    actor_user_types,
}: Props) {
    const [people, setPeople] = useState(initial);
    const [editing, setEditing] = useState<WorkspacePerson>();
    const [editing_bots, setEditingBots] = useState<WorkspacePerson>();
    const workers = bots.filter((bot) => bot.kind == "worker");

    const saved = ({ user_id, role }: { user_id: number; role: string | null }) =>
        setPeople((current) => current.map((person) => (person.id == user_id ? { ...person, role } : person)));

    const savedBots = ({ user_id, limited, bot_ids }: { user_id: number; limited: boolean; bot_ids: number[] }) =>
        setPeople((current) =>
            current.map((person) =>
                person.id == user_id ? { ...person, bots_limited: limited ? 1 : 0, bot_ids: bot_ids.join(",") } : person,
            ),
        );

    return (
        <SettingsGroup
            id="people"
            title="People"
            description="Who works here, and each one's role here: every bot in this workspace reads it when it works for them, to pitch its replies to them. It's not their bio, and they don't see it. Add members to a workspace on their own settings page; a member chats with every bot here unless you limit them to some."
        >
            <SettingsList is_empty={!people.length} empty="Nobody works here yet.">
                {people.map((person) => {
                    const target_user_types = parseUserTypes({ user_types: person.user_types }).map((user_type) => ({
                        user_type,
                    }));

                    return (
                        <WorkspacePersonRow
                            key={person.id}
                            person={person}
                            is_self={String(person.id) == String(actor_user_id)}
                            can_edit={canSetWorkspaceUserRole({ actor_user_types, target_user_types })}
                            onEdit={() => setEditing(person)}
                            can_limit_bots={canLimitWorkspaceUserBots({ actor_user_types, target_user_types })}
                            bot_count={workers.length}
                            onEditBots={() => setEditingBots(person)}
                        />
                    );
                })}
            </SettingsList>
            {editing ? (
                <WorkspaceUserRoleModal
                    workspace_id={workspace_id}
                    workspace_name={workspace_name}
                    user_id={Number(editing.id)}
                    person_name={personName(editing)}
                    role={editing.role}
                    onClose={() => setEditing(undefined)}
                    onSaved={(role) => saved({ user_id: Number(editing.id), role })}
                />
            ) : null}
            {editing_bots ? (
                <WorkspacePersonBotsModal
                    workspace_id={workspace_id}
                    workspace_name={workspace_name}
                    user_id={Number(editing_bots.id)}
                    person_name={personName(editing_bots)}
                    bots={workers}
                    limited={Number(editing_bots.bots_limited) == 1}
                    bot_ids={String(editing_bots.bot_ids || "").split(",").filter(Boolean).map(Number)}
                    onClose={() => setEditingBots(undefined)}
                    onSaved={(saved) => savedBots({ user_id: Number(editing_bots.id), ...saved })}
                />
            ) : null}
        </SettingsGroup>
    );
}
