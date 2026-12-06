import { useContext, useState } from "react";
import EmptyContent from "@moduletrace/twui/elements/EmptyContent";
import { AppContext } from "@/src/pages/__root";
import canManageCrew from "@/src/utils/rbac/can-manage-crew";
import ScopedEnvsGroup from "../../../(partials)/envs/scoped-envs-group";
import BrowserDefaultGroup from "../../../(partials)/browser-default-group";
import ExtensionsGroup from "../../../(partials)/extensions-group";
import HostDirectoryMountsGroup from "../../../(partials)/host-directory-mounts-group";
import SettingsSectionHeading from "../../../(partials)/settings-section-heading";
import SettingsShell from "../../../(partials)/settings-shell";
import WorkspaceBotsGroup from "../(partials)/workspace-bots-group";
import WorkspaceComputersGroup from "../(partials)/workspace-computers-group";
import WorkspaceDeleteGroup from "../(partials)/workspace-delete-group";
import WorkspaceDetailsGroup from "../(partials)/workspace-details-group";
import WorkspaceImageGroup from "../(partials)/workspace-image-group";
import WorkspaceModels from "../(partials)/workspace-models";
import WorkspacePeopleGroup from "../(partials)/workspace-people-group";

/**
 * A workspace's settings: its picture, context, bots, people and their
 * roles here, computers, tools
 * and MCP servers, and models,
 * then deleting it. Super admins and admins manage it; a member with no
 * bots sees an empty note.
 */
export default function WorkspaceOverview() {
    const { pageProps } = useContext(AppContext);
    const [workspace, setWorkspace] = useState(pageProps?.workspace);

    if (!workspace?.id) return null;

    const workspace_id = Number(workspace.id);
    const name = workspace.name || "Workspace";
    const harnesses = pageProps?.workspace_harness_overview?.harnesses;
    const can_manage = canManageCrew({
        user_types: pageProps?.user_types,
    });

    if (!can_manage) {
        return (
            <SettingsShell
                title={name}
                description={workspace.description || "A workspace."}
            >
                <EmptyContent title="No bots here yet. An admin adds them." />
            </SettingsShell>
        );
    }

    return (
        <SettingsShell
            title={name}
            description={
                workspace.description ||
                "Context, bots, computers and models for this workspace."
            }
        >
            <WorkspaceImageGroup workspace={workspace} />
            <WorkspaceDetailsGroup workspace={workspace} onSaved={setWorkspace} />
            <WorkspaceBotsGroup
                workspace_id={workspace_id}
                workspace_name={name}
                bots={pageProps?.workspace_bots || []}
                all_bots={pageProps?.all_bots || []}
            />
            <WorkspacePeopleGroup
                workspace_id={workspace_id}
                workspace_name={name}
                people={pageProps?.workspace_people || []}
                bots={pageProps?.workspace_bots || []}
                actor_user_id={pageProps?.user?.id}
                actor_user_types={pageProps?.user_types}
            />
            <WorkspaceComputersGroup
                workspace_id={workspace_id}
                computers={pageProps?.workspace_computers || []}
                all_computers={pageProps?.computers || []}
            />
            <HostDirectoryMountsGroup
                description="Folders on the host machine mounted here. Every bot working here sees each at <name> in the workspace's shared folder, on every computer the workspace is on."
                mounts={pageProps?.workspace_host_directories || []}
            />
            <ExtensionsGroup
                owner={{ workspace_id }}
                owner_name={name}
                description="Every bot working here gets these, the coordinator too, on top of its own, only while it works here: MCP servers, tools and skills."
                initial={pageProps?.workspace_extensions}
            />
            <ExtensionsGroup
                variant="knowledgebases"
                owner={{ workspace_id }}
                owner_name={name}
                description="Every bot working here searches these before it answers, the coordinator too, on top of its own, only while it works here."
                initial={pageProps?.workspace_extensions}
            />
            <BrowserDefaultGroup id={`browsers-workspace-${workspace_id}`} workspace_id={workspace_id} />
            <ScopedEnvsGroup initial={pageProps?.workspace_envs} />
            {harnesses?.length ? (
                <>
                    <SettingsSectionHeading
                        id="models"
                        title="Models"
                        description="Every bot working here uses these, the coordinator too. Left on “Same as the default”, each bot uses its own models, else the defaults."
                    />
                    <WorkspaceModels workspace_id={workspace_id} harnesses={harnesses} />
                </>
            ) : null}
            <WorkspaceDeleteGroup workspace={workspace} />
        </SettingsShell>
    );
}
